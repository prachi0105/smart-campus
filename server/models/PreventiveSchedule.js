import mongoose from 'mongoose';

const preventiveScheduleSchema = new mongoose.Schema(
  {
    scheduleCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Schedule title is required'],
      trim: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },
    deptCode: {
      type: String,
      trim: true,
      default: 'All Campus',
    },
    frequency: {
      type: String,
      trim: true,
      default: 'Monthly',
    },
    technician: {
      type: String,
      trim: true,
      default: 'Campus Maintenance Team',
    },
    badge: {
      type: String,
      trim: true,
      default: 'Scheduled',
    },
    badgeTone: {
      type: String,
      trim: true,
      default: 'info',
    },
    lastChecked: {
      type: String,
      trim: true,
      default: 'Pending',
    },
    lastCheckedAt: {
      type: Date,
      default: null,
    },
    lastCheckedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    notes: {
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

export const PreventiveSchedule =
  mongoose.models.PreventiveSchedule ||
  mongoose.model('PreventiveSchedule', preventiveScheduleSchema);
export default PreventiveSchedule;
