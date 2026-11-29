import mongoose from 'mongoose';

export const OPPORTUNITY_TYPES = ['Internship', 'Full-time', 'Internship + PPO', 'Training'];
export const WORK_MODES = ['On-site', 'Remote', 'Hybrid'];
export const REGISTRATION_TYPES = ['Internal', 'External'];
export const OPPORTUNITY_STATUSES = ['Draft', 'Published', 'Scheduled', 'Closed', 'Cancelled'];

const dynamicFieldSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    type: { type: String, enum: ['text', 'textarea', 'number', 'select', 'url'], default: 'text' },
    required: { type: Boolean, default: false },
    options: { type: [String], default: [] },
  },
  { _id: false }
);

const placementOpportunitySchema = new mongoose.Schema(
  {
    opportunityCode: {
      type: String,
      unique: true,
      sparse: true,
      uppercase: true,
      trim: true,
    },
    companyName: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
      maxlength: [160, 'Company name cannot exceed 160 characters'],
    },
    companyLogo: { type: String, trim: true, default: '' },
    companyWebsite: { type: String, trim: true, default: '' },
    jobRole: {
      type: String,
      required: [true, 'Job role is required'],
      trim: true,
      maxlength: [160, 'Job role cannot exceed 160 characters'],
    },
    description: {
      type: String,
      required: [true, 'Job description is required'],
      trim: true,
    },
    opportunityType: {
      type: String,
      enum: OPPORTUNITY_TYPES,
      default: 'Full-time',
    },
    location: { type: String, trim: true, default: '' },
    workMode: { type: String, enum: WORK_MODES, default: 'On-site' },

    // Eligibility & Recruitment criteria
    eligibleDepartments: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Department' }],
      default: [], // empty = all departments
    },
    eligibleBranches: { type: [String], default: [] },
    eligibleAcademicYears: { type: [String], default: [] },
    eligibleBatches: { type: [String], default: [] },
    eligibleSemesters: { type: [String], default: [] },
    minimumCGPA: { type: Number, min: 0, max: 10, default: 0 },
    maxBacklogs: { type: Number, min: 0, default: 0 },
    requiredSkills: { type: [String], default: [] },
    requiredQualifications: { type: String, trim: true, default: '' },
    salary: { type: String, trim: true, default: '' },
    stipend: { type: String, trim: true, default: '' },
    selectionProcess: { type: String, trim: true, default: '' },

    // Registration configuration
    registrationType: {
      type: String,
      enum: REGISTRATION_TYPES,
      default: 'Internal',
    },
    externalRegistrationUrl: { type: String, trim: true, default: '' },
    dynamicFormFields: { type: [dynamicFieldSchema], default: [] },
    requiredDocuments: { type: [String], default: [] },
    additionalInstructions: { type: String, trim: true, default: '' },

    startDate: { type: Date, default: Date.now },
    deadline: { type: Date, required: [true, 'Registration deadline is required'] },
    scheduledPublishAt: { type: Date, default: null },

    assignedHods: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      default: [],
    },
    assignedFaculty: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      default: [],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: OPPORTUNITY_STATUSES,
      default: 'Draft',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

placementOpportunitySchema.index({ status: 1, deadline: 1 });
placementOpportunitySchema.index({ eligibleDepartments: 1, status: 1 });
placementOpportunitySchema.index({ assignedFaculty: 1 });

export const PlacementOpportunity =
  mongoose.models.PlacementOpportunity ||
  mongoose.model('PlacementOpportunity', placementOpportunitySchema);
export default PlacementOpportunity;
