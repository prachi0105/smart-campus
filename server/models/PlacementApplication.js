import mongoose from 'mongoose';

export const APPLICATION_REG_STATUSES = [
  'Registered',
  'External Link Opened',
  'Awaiting Confirmation',
  'Verified',
  'Rejected',
];

export const VERIFICATION_STATUSES = ['Pending', 'Verified', 'Rejected'];

const placementApplicationSchema = new mongoose.Schema(
  {
    applicationId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    opportunityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PlacementOpportunity',
      required: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    studentSnapshot: {
      name: { type: String, trim: true, default: '' },
      enrollmentNumber: { type: String, trim: true, default: '' },
      email: { type: String, trim: true, default: '' },
      phone: { type: String, trim: true, default: '' },
      departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', default: null },
      departmentCode: { type: String, trim: true, default: '' },
      branch: { type: String, trim: true, default: '' },
      semester: { type: String, trim: true, default: '' },
      academicYear: { type: String, trim: true, default: '' },
      batch: { type: String, trim: true, default: '' },
      cgpa: { type: Number, default: null },
      backlogCount: { type: Number, default: 0 },
    },
    answers: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    resumeUrl: { type: String, trim: true, default: '' },
    uploadedDocuments: {
      type: [
        {
          name: { type: String, trim: true },
          url: { type: String, trim: true },
          uploadedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    registrationMethod: {
      type: String,
      enum: ['Internal', 'External'],
      default: 'Internal',
    },
    registrationStatus: {
      type: String,
      enum: APPLICATION_REG_STATUSES,
      default: 'Registered',
    },
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: 'Pending',
    },
    submittedAt: { type: Date, default: null },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    verifiedAt: { type: Date, default: null },
    remarks: { type: String, trim: true, default: '' },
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

// Prevent duplicate applications for the same student + opportunity
placementApplicationSchema.index({ opportunityId: 1, studentId: 1 }, { unique: true });
placementApplicationSchema.index({ studentId: 1, registrationStatus: 1 });
placementApplicationSchema.index({ opportunityId: 1, verificationStatus: 1 });

export const PlacementApplication =
  mongoose.models.PlacementApplication ||
  mongoose.model('PlacementApplication', placementApplicationSchema);
export default PlacementApplication;
