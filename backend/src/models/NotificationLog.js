const mongoose = require('mongoose');

/** Delivery log for outgoing messages (email today; SMS / WhatsApp later). */
const notificationLogSchema = new mongoose.Schema(
  {
    channel: { type: String, default: 'email' },
    event: String,
    to: String,
    subject: String,
    body: String,
    status: { type: String, enum: ['sent', 'failed', 'skipped'], required: true },
    error: String,
    orderNo: String,
  },
  { timestamps: true }
);

notificationLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model('NotificationLog', notificationLogSchema);
