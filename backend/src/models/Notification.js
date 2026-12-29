const mongoose = require('mongoose');

/** In-app notification, shown in the admin bell or in the customer's account. */
const notificationSchema = new mongoose.Schema(
  {
    audience: { type: String, enum: ['admin', 'user'], required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    event: String,
    title: { type: String, required: true },
    message: String,
    link: String,
    priority: { type: String, enum: ['normal', 'high'], default: 'normal' },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true }
);

notificationSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
