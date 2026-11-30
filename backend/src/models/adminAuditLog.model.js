const mongoose = require('mongoose');

const adminAuditLogSchema = new mongoose.Schema({
  admin: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, required: true, maxlength: 100 },
  entityType: { type: String, required: true, maxlength: 100 },
  entityId: { type: String, required: true, maxlength: 100 },
  timestamp: { type: Date, default: Date.now, required: true },
});

module.exports = mongoose.models.AdminAuditLog
  || mongoose.model('AdminAuditLog', adminAuditLogSchema);
