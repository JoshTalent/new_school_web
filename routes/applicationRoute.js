// routes/applicationRoute.js — admissions applications.
//
// Public:
//   POST   /application/applications                 submit an application (multipart form)
// Admin only (Authorization: Bearer <token>):
//   GET    /application/applications                 list, with filters and counts per status
//   GET    /application/applications/statistics      totals per status and program
//   GET    /application/applications/:id            full application
//   PATCH  /application/applications/:id/status      change status (with optional note)
//   PATCH  /application/applications/:id/notes       save internal review notes
//   GET    /application/applications/:id/files/:field   download an uploaded document
//   DELETE /application/applications/:id            delete application and its files
const express = require("express");
const multer = require("multer");
const path = require("path");
const Application = require("../models/applicationModel");
const ApplicationFile = require("../models/applicationFileModel");
const { requireAdmin, loginLimiter } = require("../middlewares/authentication");

const router = express.Router();

/* ------------------------------------------------------------------ Uploads */

const FILE_RULES = {
  transcripts: { label: "Result slip", maxMb: 10, types: { "application/pdf": [".pdf"] } },
  idProof: {
    label: "ID or birth certificate",
    maxMb: 5,
    types: { "application/pdf": [".pdf"], "image/jpeg": [".jpg", ".jpeg"], "image/png": [".png"] },
  },
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: Object.keys(FILE_RULES).length },
  fileFilter: (req, file, cb) => {
    const rule = FILE_RULES[file.fieldname];
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (!rule) return cb(new multer.MulterError("LIMIT_UNEXPECTED_FILE", file.fieldname));
    if (!rule.types[file.mimetype]?.includes(ext)) {
      return cb(Object.assign(new Error(`${rule.label}: this file type isn't accepted.`), { status: 400 }));
    }
    return cb(null, true);
  },
}).fields(Object.keys(FILE_RULES).map((name) => ({ name, maxCount: 1 })));

// Run multer and turn its errors into friendly 400 responses.
const handleUpload = (req, res, next) =>
  upload(req, res, (err) => {
    if (!err) return next();
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "A file is too large. The result slip can be up to 10 MB and the ID up to 5 MB."
        : err.code === "LIMIT_UNEXPECTED_FILE"
          ? "Unexpected file in the form."
          : err.message || "Couldn't read the uploaded files.";
    return res.status(400).json({ success: false, message });
  });

/* ------------------------------------------------------------------ Helpers */

const STATUSES = ["submitted", "under-review", "shortlisted", "accepted", "waitlisted", "rejected", "cancelled"];
const LEVELS = ["L3", "L4", "L5"];
const applyLimiter = loginLimiter({ limit: 5, windowMs: 60 * 60 * 1000, keyBy: "ip", name: "applications" });

const clean = (value, max = 120) => String(value ?? "").trim().slice(0, max);
const parseJson = (value) => {
  if (value && typeof value === "object") return value;
  try {
    return JSON.parse(value || "{}");
  } catch {
    return {};
  }
};
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const serverError = (res, label, error) => {
  console.error(`${label}:`, error.message);
  return res.status(500).json({ success: false, message: `${label} failed. Please try again.` });
};

// Next number like APP-2026-00042 for the current year.
const nextApplicationNumber = async () => {
  const year = new Date().getFullYear();
  const prefix = `APP-${year}-`;
  const last = await Application.findOne({ applicationNumber: { $regex: `^${prefix}` } })
    .sort({ applicationNumber: -1 })
    .select("applicationNumber")
    .lean();
  const lastSeq = last ? parseInt(last.applicationNumber.slice(prefix.length), 10) || 0 : 0;
  return `${prefix}${String(lastSeq + 1).padStart(5, "0")}`;
};

/* ------------------------------------------------------------------ Public: submit */

router.post("/applications", handleUpload, async (req, res) => {
  try {
    const waitMinutes = applyLimiter.blocked(req);
    if (waitMinutes) {
      return res.status(429).json({ success: false, message: `Too many applications from this connection. Please try again in ${waitMinutes} minutes.` });
    }

    const personal = parseJson(req.body.personalInfo);
    const location = parseJson(req.body.locationInfo);
    const course = parseJson(req.body.courseSelection);

    const personalInfo = {
      firstName: clean(personal.firstName, 60),
      lastName: clean(personal.lastName, 60),
      email: clean(personal.email, 120).toLowerCase(),
      phone: clean(personal.phone, 20),
    };
    const locationInfo = {
      province: clean(location.province, 60),
      district: clean(location.district, 60),
      sector: clean(location.sector, 60),
      cell: clean(location.cell, 60),
      village: clean(location.village, 60),
    };
    const thisYear = new Date().getFullYear();
    const courseSelection = {
      program: clean(course.program, 100),
      level: clean(course.level, 5),
      intakeYear: Number(course.intakeYear) || thisYear,
    };

    const missing = [
      ...Object.entries(personalInfo).filter(([, v]) => !v).map(([k]) => k),
      ...Object.entries(locationInfo).filter(([, v]) => !v).map(([k]) => k),
      ...(!courseSelection.program ? ["program"] : []),
    ];
    if (missing.length) {
      return res.status(400).json({ success: false, message: "Please fill in all required fields.", missing });
    }
    if (!/^\S+@\S+\.\S+$/.test(personalInfo.email)) {
      return res.status(400).json({ success: false, message: "Please enter a valid email address.", field: "email" });
    }
    if (!/^\+?[0-9\s-]{9,15}$/.test(personalInfo.phone)) {
      return res.status(400).json({ success: false, message: "Please enter a valid phone number.", field: "phone" });
    }
    if (!LEVELS.includes(courseSelection.level)) {
      return res.status(400).json({ success: false, message: "Please choose a level (L3, L4 or L5).", field: "level" });
    }
    if (courseSelection.intakeYear < thisYear || courseSelection.intakeYear > thisYear + 1) {
      return res.status(400).json({ success: false, message: "Please choose a valid intake year.", field: "intakeYear" });
    }
    if (String(req.body.termsAgreed) !== "true") {
      return res.status(400).json({ success: false, message: "Please confirm your details are correct.", field: "termsAgreed" });
    }

    for (const [field, files] of Object.entries(req.files || {})) {
      const rule = FILE_RULES[field];
      if (files[0].size > rule.maxMb * 1024 * 1024) {
        return res.status(400).json({ success: false, message: `${rule.label} is larger than ${rule.maxMb} MB.`, field });
      }
    }

    applyLimiter.fail(req); // counts every accepted-looking submission towards the hourly limit

    const duplicate = await Application.findOne({
      "personalInfo.email": personalInfo.email,
      "courseSelection.program": courseSelection.program,
      "courseSelection.intakeYear": courseSelection.intakeYear,
      status: { $ne: "cancelled" },
    })
      .select("applicationNumber")
      .lean();
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: `You've already applied for ${courseSelection.program} for ${courseSelection.intakeYear} (application ${duplicate.applicationNumber}). Contact the school if you need to change it.`,
        applicationNumber: duplicate.applicationNumber,
      });
    }

    // Save the application, retrying if two people get the same number at the same moment.
    let application;
    for (let attempt = 0; attempt < 5 && !application; attempt++) {
      try {
        application = await Application.create({
          personalInfo,
          locationInfo,
          courseSelection,
          termsAgreed: true,
          status: "submitted",
          submittedAt: new Date(),
          applicationNumber: await nextApplicationNumber(),
          ipAddress: req.ip,
          userAgent: clean(req.headers["user-agent"], 300),
        });
      } catch (error) {
        if (error.code !== 11000) throw error;
      }
    }
    if (!application) throw new Error("Couldn't assign an application number");

    // Store uploaded documents.
    const documents = {};
    for (const [field, files] of Object.entries(req.files || {})) {
      const file = files[0];
      const stored = await ApplicationFile.create({
        application: application._id,
        field,
        filename: clean(file.originalname, 200),
        mimetype: file.mimetype,
        size: file.size,
        data: file.buffer,
      });
      documents[field] = { filename: stored.filename, size: stored.size, mimetype: stored.mimetype, fileId: stored._id, uploadedAt: new Date() };
    }
    if (Object.keys(documents).length) {
      await Application.updateOne({ _id: application._id }, { $set: { documents } });
    }

    return res.status(201).json({
      success: true,
      message: "Application received.",
      applicationNumber: application.applicationNumber,
      submittedAt: application.submittedAt,
    });
  } catch (error) {
    return serverError(res, "Submitting the application", error);
  }
});

/* ------------------------------------------------------------------ Admin */

const LIST_FIELDS = "applicationNumber personalInfo courseSelection locationInfo.district locationInfo.province status submittedAt createdAt documents.transcripts.filename documents.idProof.filename";

router.get("/applications", requireAdmin, async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const filter = { status: { $ne: "draft" } };
    if (req.query.status && req.query.status !== "all") filter.status = req.query.status;
    if (req.query.program && req.query.program !== "all") filter["courseSelection.program"] = req.query.program;
    if (req.query.level && req.query.level !== "all") filter["courseSelection.level"] = req.query.level;
    if (req.query.intakeYear) filter["courseSelection.intakeYear"] = Number(req.query.intakeYear);
    const search = clean(req.query.search, 80);
    if (search) {
      const rx = new RegExp(escapeRegex(search), "i");
      filter.$or = [
        { "personalInfo.firstName": rx },
        { "personalInfo.lastName": rx },
        { "personalInfo.email": rx },
        { "personalInfo.phone": rx },
        { applicationNumber: rx },
      ];
    }
    const sort = req.query.sort === "oldest" ? { submittedAt: 1, createdAt: 1 } : { submittedAt: -1, createdAt: -1 };

    const [items, total, byStatus] = await Promise.all([
      Application.find(filter).select(LIST_FIELDS).sort(sort).skip((page - 1) * limit).limit(limit).lean(),
      Application.countDocuments(filter),
      Application.aggregate([{ $match: { status: { $ne: "draft" } } }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
    ]);

    return res.status(200).json({
      success: true,
      data: items,
      statusCounts: Object.fromEntries(byStatus.map((s) => [s._id, s.count])),
      pagination: { total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (error) {
    return serverError(res, "Loading applications", error);
  }
});

router.get("/applications/statistics", requireAdmin, async (req, res) => {
  try {
    const notDraft = { status: { $ne: "draft" } };
    const [byStatus, byProgram, total] = await Promise.all([
      Application.aggregate([{ $match: notDraft }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
      Application.aggregate([{ $match: notDraft }, { $group: { _id: "$courseSelection.program", count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
      Application.countDocuments(notDraft),
    ]);
    return res.status(200).json({ success: true, data: { total, byStatus, byProgram } });
  } catch (error) {
    return serverError(res, "Loading statistics", error);
  }
});

router.get("/applications/:id", requireAdmin, async (req, res) => {
  try {
    const application = await Application.findById(req.params.id).select("-ipAddress -userAgent").lean();
    if (!application) return res.status(404).json({ success: false, message: "Application not found." });
    return res.status(200).json({ success: true, data: application });
  } catch (error) {
    if (error.name === "CastError") return res.status(404).json({ success: false, message: "Application not found." });
    return serverError(res, "Loading the application", error);
  }
});

router.patch("/applications/:id/status", requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    if (!STATUSES.includes(status)) return res.status(400).json({ success: false, message: "Unknown status." });
    const application = await Application.findById(req.params.id);
    if (!application) return res.status(404).json({ success: false, message: "Application not found." });
    application.status = status;
    application.reviewedBy = req.admin._id;
    application.reviewedAt = new Date();
    await application.save(); // the model's pre-save hook adds a history entry
    const last = application.statusHistory[application.statusHistory.length - 1];
    if (last) {
      last.changedBy = req.admin._id;
      last.notes = clean(req.body.note, 500) || undefined;
      await application.save();
    }
    return res.status(200).json({ success: true, message: `Status changed to ${status}.`, data: { status: application.status, statusHistory: application.statusHistory } });
  } catch (error) {
    if (error.name === "CastError") return res.status(404).json({ success: false, message: "Application not found." });
    return serverError(res, "Updating the status", error);
  }
});

router.patch("/applications/:id/notes", requireAdmin, async (req, res) => {
  try {
    const application = await Application.findByIdAndUpdate(
      req.params.id,
      { reviewNotes: clean(req.body.reviewNotes, 2000), reviewedBy: req.admin._id, reviewedAt: new Date() },
      { new: true },
    ).select("reviewNotes reviewedAt");
    if (!application) return res.status(404).json({ success: false, message: "Application not found." });
    return res.status(200).json({ success: true, message: "Notes saved.", data: application });
  } catch (error) {
    if (error.name === "CastError") return res.status(404).json({ success: false, message: "Application not found." });
    return serverError(res, "Saving notes", error);
  }
});

router.get("/applications/:id/files/:field", requireAdmin, async (req, res) => {
  try {
    if (!FILE_RULES[req.params.field]) return res.status(404).json({ success: false, message: "File not found." });
    const file = await ApplicationFile.findOne({ application: req.params.id, field: req.params.field }).select("+data");
    if (!file) return res.status(404).json({ success: false, message: "File not found." });
    res.setHeader("Content-Type", file.mimetype);
    res.setHeader("Content-Length", file.data.length);
    res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(file.filename)}"`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    return res.end(file.data);
  } catch (error) {
    if (error.name === "CastError") return res.status(404).json({ success: false, message: "File not found." });
    return serverError(res, "Downloading the file", error);
  }
});

router.delete("/applications/:id", requireAdmin, async (req, res) => {
  try {
    const removed = await Application.findByIdAndDelete(req.params.id);
    if (!removed) return res.status(404).json({ success: false, message: "Application not found." });
    await ApplicationFile.deleteMany({ application: removed._id });
    return res.status(200).json({ success: true, message: `Application ${removed.applicationNumber || ""} deleted.`.trim() });
  } catch (error) {
    if (error.name === "CastError") return res.status(404).json({ success: false, message: "Application not found." });
    return serverError(res, "Deleting the application", error);
  }
});

module.exports = router;
