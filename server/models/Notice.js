import mongoose from 'mongoose';

export const NOTICE_CATEGORIES = [
  'Academic',
  'Examination',
  'Events',
  'General',
  'Placement',
  'Emergency',
];
export const NOTICE_PRIORITIES = ['Normal', 'Important', 'Urgent'];
export const NOTICE_STATUSES = ['Draft', 'Scheduled', 'Published', 'Expired'];
export const NOTICE_AUDIENCES = [
  'All',
  'Students',
  'Faculty',
  'Staff',
  'Specific Department',
];

const noticeSchema = new mongoose.Schema(
  {
    noticeCode: {
      type: String,
      unique: true,
      sparse: true,
      uppercase: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Notice title is required'],
      trim: true,
      maxlength: [200, 'Notice title cannot exceed 200 characters'],
    },
    description: {
      type: String,
      required: [true, 'Notice description is required'],
      trim: true,
    },
    category: {
      type: String,
      enum: {
        values: NOTICE_CATEGORIES,
        message: '{VALUE} is not a valid notice category',
      },
      default: 'General',
    },
    priority: {
      type: String,
      enum: {
        values: NOTICE_PRIORITIES,
        message: '{VALUE} is not a valid notice priority',
      },
      default: 'Normal',
    },
    status: {
      type: String,
      required: true,
      enum: {
        values: NOTICE_STATUSES,
        message: '{VALUE} is not a valid notice status',
      },
      default: 'Draft',
    },
    audience: {
      type: String,
      required: true,
      enum: {
        values: NOTICE_AUDIENCES,
        message: '{VALUE} is not a valid notice audience',
      },
      default: 'All',
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null, // null indicates All Campus
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Creator user reference is required'],
    },
    publishDate: {
      type: Date,
      required: [true, 'Publish date is required'],
    },
    expiryDate: {
      type: Date,
      required: [true, 'Expiry date is required'],
      validate: {
        validator(val) {
          if (!val || !this.publishDate) return true;
          return val >= this.publishDate;
        },
        message: 'Expiry date cannot be earlier than publish date',
      },
    },
    pinned: {
      type: Boolean,
      default: false,
    },
    attachmentUrl: {
      type: String,
      trim: true,
      default: '',
    },
    attachmentName: {
      type: String,
      trim: true,
      default: '',
    },
    targetScope: {
      recipientGroup: { type: String, trim: true, default: 'all' },
      branch: { type: String, trim: true, default: '' },
      semester: { type: String, trim: true, default: '' },
      academicYear: { type: String, trim: true, default: '' },
      section: { type: String, trim: true, default: '' },
    },
    targetUsers: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      default: [],
    },
    notificationBatchId: {
      type: String,
      trim: true,
      default: '',
    },
    auditLogs: {
      type: [
        {
          action: { type: String, trim: true },
          actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
          actorName: { type: String, trim: true },
          details: { type: String, trim: true },
          at: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

noticeSchema.index({ status: 1, publishDate: -1 });
noticeSchema.index({ expiryDate: 1 });
noticeSchema.index({ department: 1, status: 1 });
noticeSchema.index({ createdBy: 1 });

export const Notice = mongoose.models.Notice || mongoose.model('Notice', noticeSchema);
export default Notice;
