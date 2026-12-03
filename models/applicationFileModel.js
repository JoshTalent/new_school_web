const mongoose = require("mongoose");

// Files uploaded with an application (result slip, ID, ...).
// Kept in MongoDB rather than on the server's disk, because Render's disk is wiped on every deploy.
const applicationFileSchema = new mongoose.Schema(
  {
    application: { type: mongoose.Schema.Types.ObjectId, ref: "Application", required: true, index: true },
    field: { type: String, required: true },
    filename: { type: String, required: true },
    mimetype: { type: String, required: true },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true, select: false },
  },
  { timestamps: true },
);

module.exports = mongoose.model("ApplicationFile", applicationFileSchema);
