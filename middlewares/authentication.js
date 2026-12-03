const jwt = require("jsonwebtoken");
const adminModel = require("../models/adminModel");
require("dotenv").config();

const authorizeAdmin = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
  
    if (!authHeader || !authHeader.startsWith("Baerer ")) {
      return res.status(401).json({ message: " no token provided" });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);


    const user = await adminModel.findById(decoded.id);

    if (!user) {
      return res
        .status(401)
        .json({ message: "Unauthorized attempt detected." });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res
        .status(401)
        .json({ message: "Token expired, please login again." });
    }
    console.log(error.message);
    return res
      .status(500)
      .json({ message: " error found on server ", error: error.message });
  }
};

/* ------------------------------------------------------------------ Login tokens
 * Used by the admin-only application routes. Login returns a token; the dashboard sends it as
 * "Authorization: Bearer <token>". Set JWT_SECRET (32+ random characters) on Render; without it a
 * temporary secret is used and admins have to sign in again after each server restart.
 */
const crypto = require("crypto");

const TOKEN_TTL = process.env.JWT_EXPIRES_IN || "12h";
let secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32) {
  secret = crypto.randomBytes(48).toString("hex");
  console.warn("⚠️  JWT_SECRET is not set (or shorter than 32 characters). Using a temporary secret: admins must sign in again after a restart.");
}

const signToken = (admin) => jwt.sign({ id: admin._id.toString() }, secret, { expiresIn: TOKEN_TTL });

const requireAdmin = async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ success: false, message: "Please sign in to continue." });
  }
  let payload;
  try {
    payload = jwt.verify(token, secret);
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: error.name === "TokenExpiredError" ? "Your session has expired. Please sign in again." : "Invalid session. Please sign in again.",
    });
  }
  try {
    const admin = await adminModel.findById(payload.id).select("-password");
    if (!admin) return res.status(401).json({ success: false, message: "This account no longer exists." });
    req.admin = admin;
    return next();
  } catch (error) {
    console.error("Auth check failed:", error.message);
    return res.status(500).json({ success: false, message: "Couldn't verify your session." });
  }
};

// Small in-memory rate limiter. keyBy "ip" or "ip+email".
const attempts = new Map();
const loginLimiter = ({ limit = 8, windowMs = 15 * 60 * 1000, keyBy = "ip+email", name = "login" } = {}) => ({
  key: (req) => (keyBy === "ip" ? `${name}|${req.ip}` : `${name}|${req.ip}|${String(req.body?.email || "").toLowerCase()}`),
  blocked(req) {
    const entry = attempts.get(this.key(req));
    if (!entry) return 0;
    if (Date.now() > entry.reset) {
      attempts.delete(this.key(req));
      return 0;
    }
    return entry.count >= limit ? Math.ceil((entry.reset - Date.now()) / 60000) : 0;
  },
  fail(req) {
    const key = this.key(req);
    const entry = attempts.get(key);
    if (!entry || Date.now() > entry.reset) attempts.set(key, { count: 1, reset: Date.now() + windowMs });
    else entry.count += 1;
  },
  succeed(req) {
    attempts.delete(this.key(req));
  },
});

module.exports = authorizeAdmin;
module.exports.requireAdmin = requireAdmin;
module.exports.signToken = signToken;
module.exports.loginLimiter = loginLimiter;
