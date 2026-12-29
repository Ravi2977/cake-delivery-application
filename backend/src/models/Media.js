const mongoose = require('mongoose');

const mediaSchema = new mongoose.Schema(
  {
    originalName: String,
    url: { type: String, required: true }, // "/uploads/..." for local, absolute https URL for cloud drivers
    driver: { type: String, enum: ['local', 'cloudinary'], required: true },
    key: String, // local file name or cloudinary public_id - needed to delete the file
    mime: String,
    size: Number,
    width: Number,
    height: Number,
    alt: String,
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  },
  { timestamps: true }
);

mediaSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Media', mediaSchema);
