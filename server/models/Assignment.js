import mongoose from 'mongoose';

export const ASSIGNMENT_TYPES = ['Faculty', 'Student', 'Department'];
export const ASSIGNMENT_STATUSES = ['Active', 'Pending', 'Overdue', 'Returned'];

const assignmentSchema = new mongoose.Schema(
  {
    assignmentCode: {
      type: String,
      unique: true,
      sparse: true,
      uppercase: true,
      trim: true,
    },
    asset: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Asset',
      required: [true, 'Asset reference is required'],
    },
    assignedToUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: [true, 'Department reference is required'],
    },
    assignType: {
      type: String,
      required: true,
      enum: {
        values: ASSIGNMENT_TYPES,
        message: '{VALUE} is not a valid assignment type',
      },
      default: 'Faculty',
    },
    issuedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    issueDate: {
      type: Date,
      required: [true, 'Issue date is required'],
      default: Date.now,
    },
    expectedReturnDate: {
      type: Date,
      default: null,
    },
    returnDate: {
      type: Date,
      default: null,
      validate: {
        validator(val) {
          if (!val || !this.issueDate) return true;
          return val >= this.issueDate;
        },
        message: 'Return date cannot be earlier than issue date',
      },
    },
    status: {
      type: String,
      required: true,
      enum: {
        values: ASSIGNMENT_STATUSES,
        message: '{VALUE} is not a valid assignment status',
      },
      default: 'Active',
    },
    purpose: {
      type: String,
      trim: true,
      default: '',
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

assignmentSchema.pre('validate', function validateRecipient(next) {
  if (this.assignType !== 'Department' && !this.assignedToUser) {
    this.invalidate('assignedToUser', 'assignedToUser is required for Faculty/Student assignments');
  }
  next();
});

assignmentSchema.index({ asset: 1, status: 1 });
assignmentSchema.index({ assignedToUser: 1, status: 1 });
assignmentSchema.index({ department: 1, status: 1 });
assignmentSchema.index({ issueDate: -1 });

export const Assignment =
  mongoose.models.Assignment || mongoose.model('Assignment', assignmentSchema);
export default Assignment;
