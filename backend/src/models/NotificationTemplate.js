const mongoose = require('mongoose');

/** Editable message for one event. {placeholders} are replaced when sending. */
const notificationTemplateSchema = new mongoose.Schema(
  {
    event: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    audience: { type: String, enum: ['customer', 'admin'], default: 'customer' },
    subject: { type: String, required: true },
    body: { type: String, required: true },
    variables: String, // help text listing available placeholders
    emailEnabled: { type: Boolean, default: true },
    inAppEnabled: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('NotificationTemplate', notificationTemplateSchema);
