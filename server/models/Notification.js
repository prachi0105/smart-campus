import mongoose from 'mongoose';

export const NOTIFICATION_CATEGORIES = [
  'Urgent Alert',
  'Academic',
  'Department Announcement',
  'Placement & Internship',
  'Examination',
  'Attendance',
  'Events & Workshops',
  'General',
  'Maintenance',
  // Legacy / system categories preserved for auditService compatibility
  'Asset Alerts',
  'Maintenance Updates',
  'Assignment Alerts',
  'Notice Updates',
  'System Alerts',
  'User Activities',
];

export const NOTIFICATION_PRIORITIES = ['Critical', 'High', 'Normal', 'Medium', 'Low'];

export const DELIVERY_STATUSES = ['Created', 'Scheduled', 'Delivered', 'Read', 'Expired'];

const notificationSchema = new mongoose.Schema(
  {
    batchId: {
      type: String,
      trim: true,
      index: true,
      default: null,
    },
    title: {
      type: String,
      required: [true, 'Notification title is required'],
      trim: true,
      maxlength: [200, 'Notification title cannot exceed 200 characters'],
    },
    message: {
      type: String,
      required: [true, 'Notification message is required'],
      trim: true,
    },
    category: {
      type: String,
      enum: {
        values: NOTIFICATION_CATEGORIES,
        message: '{VALUE} is not a valid notification category',
      },
      default: 'General',
    },
    priority: {
      type: String,
      enum: {
        values: NOTIFICATION_PRIORITIES,
        message: '{VALUE} is not a valid notification priority',
      },
      default: 'Normal',
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    senderRole: {
      type: String,
      trim: true,
      default: 'System',
    },
    senderName: {
      type: String,
      trim: true,
      default: 'Smart Campus System',
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },
    recipientUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    recipientDepartment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },
    recipientRole: {
      type: String,
      trim: true,
      default: '',
    },
    recipientGroup: {
      type: String,
      trim: true,
      default: '',
    },
    scheduledAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
    deliveryStatus: {
      type: String,
      enum: DELIVERY_STATUSES,
      default: 'Delivered',
    },
    relatedEntityType: {
      type: String,
      enum: ['Asset', 'Assignment', 'MaintenanceTicket', 'Notice', 'DisplayScreen', 'User', 'StudentProfile', null],
      default: null,
    },
    relatedEntityId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    relatedRoute: {
      type: String,
      trim: true,
      default: '/notifications',
    },
    actionUrl: {
      type: String,
      trim: true,
      default: '/notifications',
    },
    attachmentUrl: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

notificationSchema.pre('validate', function validateTarget(next) {
  if (!this.recipientUser && !this.recipientDepartment) {
    this.invalidate(
      'recipientUser',
      'Notification must target either a recipientUser or a recipientDepartment'
    );
  }
  next();
});

notificationSchema.index({ recipientUser: 1, isRead: 1, deliveryStatus: 1, createdAt: -1 });
notificationSchema.index({ recipientDepartment: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ senderId: 1, batchId: 1, createdAt: -1 });
notificationSchema.index({ deliveryStatus: 1, scheduledAt: 1 });
notificationSchema.index({ category: 1, priority: 1 });

export const Notification =
  mongoose.models.Notification || mongoose.model('Notification', notificationSchema);
export default Notification;
