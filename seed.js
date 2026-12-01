// seed.js - Populates the database with demo/seed data.
//
// Usage:
//   npm run seed          (run once from the command line)
//
// It is also exported so the server can run it automatically on startup
// (see AUTO_SEED_DATA in .env). The script is idempotent: existing documents
// are detected by their natural key and skipped, so it is safe to run often.
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const Admin = require("./models/adminModel");
const Event = require("./models/eventsModel");
const Leader = require("./models/leaderModel");
const Document = require("./models/documentModel");
const Gallery = require("./models/galleryModel");
const Notification = require("./models/notificationModel");
const Contact = require("./models/contactModel");
const Application = require("./models/applicationModel");

const DAY = 24 * 60 * 60 * 1000;
const now = () => new Date();
const futureDate = (days) => new Date(Date.now() + days * DAY);
const currentYear = new Date().getFullYear();

// ---------------------------------------------------------------------------
// Seed data
// ---------------------------------------------------------------------------

const buildAdminSeed = async () => {
  const email = (process.env.DEFAULT_ADMIN_EMAIL || "admin@example.com")
    .toLowerCase()
    .trim();
  const password = process.env.DEFAULT_ADMIN_PASSWORD || "Admin@123";
  const hashedPassword = await bcrypt.hash(password, 10);

  return [
    {
      email,
      password: hashedPassword,
    },
  ];
};

const leaderSeed = [
  {
    id: 1,
    name: "Dr. Jean Mugisha",
    role: "Head of School",
    image: "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=400",
    social: { linkedin: "#", email: "head@school.rw" },
    category: "Administration",
    phone: "+250 788 000 001",
    profession: "Educator",
  },
  {
    id: 2,
    name: "Marie Claire Uwimana",
    role: "Academic Director",
    image: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400",
    social: { linkedin: "#", email: "academic@school.rw" },
    category: "Administration",
    phone: "+250 788 000 002",
    profession: "Educator",
  },
  {
    id: 3,
    name: "Patrick Habimana",
    role: "Head of Science Department",
    image: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400",
    social: { linkedin: "#", email: "science@school.rw" },
    category: "Teaching Staff",
    phone: "+250 788 000 003",
    profession: "Physics Teacher",
  },
  {
    id: 4,
    name: "Grace Mutoni",
    role: "Student Council President",
    image: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400",
    social: { linkedin: "#", email: "studentcouncil@school.rw" },
    category: "Students",
    phone: "+250 788 000 004",
    profession: "Student",
  },
];

const eventSeed = [
  {
    id: 101,
    title: "Annual Science Fair",
    description:
      "Students showcase innovative science projects and compete for the school science trophy.",
    image:
      "https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=800",
    date: futureDate(30),
    time: "09:00 AM",
    location: "Main Campus Auditorium",
    category: "Academic",
    attendees: 0,
    maxAttendees: 250,
    isActive: true,
  },
  {
    id: 102,
    title: "Inter-School Sports Tournament",
    description:
      "A friendly tournament bringing together students from neighboring schools in football and basketball.",
    image:
      "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=800",
    date: futureDate(45),
    time: "08:30 AM",
    location: "School Sports Ground",
    category: "Sports",
    attendees: 0,
    maxAttendees: 400,
    isActive: true,
  },
  {
    id: 103,
    title: "Parent-Teacher Conference",
    description:
      "Parents meet teachers to discuss student progress and the academic plan for the term.",
    image:
      "https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=800",
    date: futureDate(14),
    time: "02:00 PM",
    location: "Classroom Block B",
    category: "Community",
    attendees: 0,
    maxAttendees: 180,
    isActive: true,
  },
  {
    id: 104,
    title: "Cultural Heritage Day",
    description:
      "A celebration of Rwandan culture through music, dance, traditional food, and art.",
    image:
      "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=800",
    date: futureDate(60),
    time: "10:00 AM",
    location: "School Courtyard",
    category: "Cultural",
    attendees: 0,
    maxAttendees: 500,
    isActive: true,
  },
];

const documentSeed = [
  {
    name: "Student Handbook 2026",
    category: "administrative",
    description:
      "School rules, code of conduct, and general information for students and parents.",
    fileSize: "2.4 MB",
    fileType: "PDF",
    url: "https://example.com/docs/student-handbook-2026.pdf",
  },
  {
    name: "Academic Calendar 2026",
    category: "academic",
    description: "Important dates, terms, holidays, and examination periods.",
    fileSize: "1.1 MB",
    fileType: "PDF",
    url: "https://example.com/docs/academic-calendar-2026.pdf",
  },
  {
    name: "School Fees Structure",
    category: "financial",
    description: "Fee breakdown per level and payment instructions.",
    fileSize: "640 KB",
    fileType: "PDF",
    url: "https://example.com/docs/fees-structure.pdf",
  },
  {
    name: "Admission Announcement",
    category: "announcement",
    description: "Application requirements and deadlines for the next intake.",
    fileSize: "320 KB",
    fileType: "DOCX",
    url: "https://example.com/docs/admission-announcement.docx",
  },
];

const gallerySeed = [
  {
    title: "Graduation Ceremony",
    description: "The graduating class celebrating the end of the academic year.",
    category: "Events",
    imageUrl:
      "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=800",
    altText: "Students at a graduation ceremony",
  },
  {
    title: "Science Laboratory",
    description: "Students performing experiments in the modern science lab.",
    category: "Facilities",
    imageUrl:
      "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=800",
    altText: "Modern school science laboratory",
  },
  {
    title: "Library Reading Area",
    description: "A quiet space for study and research.",
    category: "Facilities",
    imageUrl:
      "https://images.unsplash.com/photo-1521587760476-6c12a4b040da?w=800",
    altText: "School library reading area",
  },
  {
    title: "Football Match",
    description: "The school team competing in the regional league.",
    category: "Sports",
    imageUrl:
      "https://images.unsplash.com/photo-1508098682722-e99c43a406b2?w=800",
    altText: "Students playing football",
  },
  {
    title: "Cultural Dance Performance",
    description: "Traditional dance performed during Cultural Heritage Day.",
    category: "Culture",
    imageUrl:
      "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=800",
    altText: "Traditional dance performance",
  },
];

const notificationSeed = [
  {
    title: "Welcome to the school portal",
    message:
      "The new school management portal is now live. Explore announcements, events, and resources.",
    type: "info",
  },
  {
    title: "Exam timetable published",
    message: "The end-of-term examination timetable is now available in the Documents section.",
    type: "success",
  },
  {
    title: "Fee payment deadline approaching",
    message: "Please settle outstanding school fees before the end of the month.",
    type: "warning",
  },
  {
    title: "Parent-Teacher Conference",
    message: "Join us for the Parent-Teacher Conference next week in Classroom Block B.",
    type: "info",
  },
];

const contactSeed = [
  {
    firstname: "Alice",
    lastname: "Uwase",
    email: "alice.uwase@example.com",
    subject: "Admission inquiry",
    message:
      "Hello, I would like to know the admission requirements for senior one. Thank you.",
    status: "new",
  },
  {
    firstname: "Emmanuel",
    lastname: "Nkurunziza",
    email: "emmanuel.n@example.com",
    subject: "School fees information",
    message: "Could you please share the fee structure for the next academic year?",
    status: "read",
  },
  {
    firstname: "Diane",
    lastname: "Mukamana",
    email: "diane.m@example.com",
    subject: "Transport services",
    message: "Do you provide school bus services in the Kicukiro area?",
    status: "replied",
  },
];

const applicationSeed = [
  {
    applicationNumber: `APP-${currentYear}-00001`,
    personalInfo: {
      firstName: "Kevin",
      lastName: "Byiringiro",
      email: "kevin.byiringiro@example.com",
      phone: "+250788123456",
      dateOfBirth: new Date("2010-05-14"),
      gender: "male",
      nationality: "Rwandan",
    },
    locationInfo: {
      province: "Kigali City",
      district: "Gasabo",
      sector: "Remera",
      cell: "Rukiri I",
      village: "Amahoro",
      address: "KG 11 Ave",
      postalCode: "0000",
    },
    courseSelection: {
      program: "General Science",
      level: "secondary",
      specialization: "Biology and Chemistry",
      intakeYear: currentYear,
      intakeSemester: "september",
      modeOfStudy: "full-time",
    },
    education: [
      {
        institution: "Green Hills Primary School",
        qualification: "Primary Leaving Certificate",
        fieldOfStudy: "General",
        startYear: currentYear - 6,
        endYear: currentYear,
        grade: "A",
        isCompleted: true,
      },
    ],
    additionalInfo: {
      skills: ["Mathematics", "Public speaking"],
      languages: [
        { language: "Kinyarwanda", proficiency: "native" },
        { language: "English", proficiency: "advanced" },
      ],
      hobbies: ["Football", "Reading"],
    },
    termsAgreed: true,
    status: "submitted",
    submittedAt: now(),
    statusHistory: [
      { status: "submitted", changedAt: now(), notes: "Seed application" },
    ],
  },
  {
    applicationNumber: `APP-${currentYear}-00002`,
    personalInfo: {
      firstName: "Sandrine",
      lastName: "Ingabire",
      email: "sandrine.ingabire@example.com",
      phone: "+250788654321",
      dateOfBirth: new Date("2008-11-02"),
      gender: "female",
      nationality: "Rwandan",
    },
    locationInfo: {
      province: "Kigali City",
      district: "Kicukiro",
      sector: "Niboye",
      cell: "Gatare",
      village: "Umucyo",
      address: "KK 15 Rd",
      postalCode: "0000",
    },
    courseSelection: {
      program: "Computer Science",
      level: "diploma",
      specialization: "Software Development",
      intakeYear: currentYear,
      intakeSemester: "september",
      modeOfStudy: "full-time",
    },
    education: [
      {
        institution: "Nyamirambo Secondary School",
        qualification: "Ordinary Level Certificate",
        fieldOfStudy: "Sciences",
        startYear: currentYear - 4,
        endYear: currentYear,
        grade: "B+",
        isCompleted: true,
      },
    ],
    additionalInfo: {
      skills: ["Programming", "Problem solving"],
      languages: [
        { language: "Kinyarwanda", proficiency: "native" },
        { language: "English", proficiency: "advanced" },
        { language: "French", proficiency: "intermediate" },
      ],
      hobbies: ["Coding", "Basketball"],
    },
    termsAgreed: true,
    status: "under-review",
    submittedAt: now(),
    statusHistory: [
      { status: "submitted", changedAt: now(), notes: "Seed application" },
      { status: "under-review", changedAt: now(), notes: "Under review" },
    ],
  },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function seedCollection(label, model, items, keyFields) {
  let created = 0;
  let skipped = 0;

  for (const item of items) {
    const filter = {};
    for (const field of keyFields) {
      filter[field] = item[field];
    }

    const existing = await model.findOne(filter);
    if (existing) {
      skipped += 1;
      continue;
    }

    try {
      await model.create(item);
      created += 1;
    } catch (error) {
      // Duplicate key (e.g. a unique index on another field) - treat as existing.
      if (error.code === 11000) {
        skipped += 1;
        continue;
      }
      throw error;
    }
  }

  const marker = created > 0 ? "✅" : "•";
  console.log(
    `  ${marker} ${label}: ${created} created, ${skipped} already existed`,
  );

  return { created, skipped };
}

// ---------------------------------------------------------------------------
// Main seeder
// ---------------------------------------------------------------------------

async function seedDatabase({ includeAdmin = true } = {}) {
  console.log("🌱 Seeding database...");
  const summary = {};

  if (includeAdmin) {
    const admins = await buildAdminSeed();
    summary.admins = await seedCollection("admins", Admin, admins, ["email"]);
  }

  summary.events = await seedCollection("events", Event, eventSeed, ["id"]);
  summary.leaders = await seedCollection("leaders", Leader, leaderSeed, ["id"]);
  summary.documents = await seedCollection("documents", Document, documentSeed, [
    "name",
  ]);
  summary.gallery = await seedCollection("gallery", Gallery, gallerySeed, [
    "title",
  ]);
  summary.notifications = await seedCollection(
    "notifications",
    Notification,
    notificationSeed,
    ["title"],
  );
  summary.contacts = await seedCollection("contacts", Contact, contactSeed, [
    "email",
    "subject",
  ]);
  summary.applications = await seedCollection(
    "applications",
    Application,
    applicationSeed,
    ["applicationNumber"],
  );

  const totalCreated = Object.values(summary).reduce(
    (sum, entry) => sum + entry.created,
    0,
  );
  console.log(`🌱 Seed complete. ${totalCreated} document(s) created.`);

  return summary;
}

// ---------------------------------------------------------------------------
// Run directly: node seed.js / npm run seed
// ---------------------------------------------------------------------------

if (require.main === module) {
  const mongoUri =
    process.env.MONGO_URI || "mongodb://localhost:27017/school";

  mongoose
    .connect(mongoUri)
    .then(async () => {
      console.log(
        `✅ Connected to MongoDB: ${mongoose.connection.db.databaseName}`,
      );
      await seedDatabase();
    })
    .catch((error) => {
      console.error("❌ Seeding failed:", error.message);
      process.exitCode = 1;
    })
    .finally(async () => {
      await mongoose.connection.close();
      console.log("🔌 Connection closed");
    });
}

module.exports = { seedDatabase, seedData: seedDatabase };
