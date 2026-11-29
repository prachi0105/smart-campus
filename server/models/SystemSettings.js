import mongoose from 'mongoose';

const systemSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'global',
      immutable: true,
    },
    institutionName: {
      type: String,
      required: [true, 'Institution name is required'],
      trim: true,
      default: 'Smart Campus Institute of Technology',
    },
    timezone: {
      type: String,
      trim: true,
      default: 'IST',
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    contactEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: 'admin@smartcampus.edu',
    },
    contactPhone: {
      type: String,
      trim: true,
      default: '',
    },
    requireCoordinatorApproval: {
      type: Boolean,
      default: true,
    },
    assetPrefix: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'AST-',
    },
    allowedAssetStatuses: {
      type: [String],
      default: ['Available', 'Assigned', 'Under Maintenance', 'Damaged'],
    },
    allowedAssetCategories: {
      type: [String],
      default: ['Laptops', 'Desktops', 'Projectors', 'Printers', 'Networking', 'Furniture'],
    },
    allowedMaintenanceCategories: {
      type: [String],
      default: ['Preventive', 'Corrective', 'Emergency'],
    },
    security: {
      passwordPolicy: {
        type: String,
        enum: ['basic', 'medium', 'strong'],
        default: 'strong',
      },
      sessionTimeoutMinutes: {
        type: Number,
        min: [5, 'Session timeout must be at least 5 minutes'],
        max: [1440, 'Session timeout cannot exceed 1440 minutes'],
        default: 30,
      },
      twoFactorEnabled: {
        type: Boolean,
        default: true,
      },
    },
    notificationPreferences: {
      email: { type: Boolean, default: true },
      inApp: { type: Boolean, default: true },
      push: { type: Boolean, default: false },
      criticalMaintenance: { type: Boolean, default: true },
      overdueAssignments: { type: Boolean, default: true },
      screenOffline: { type: Boolean, default: true },
      dailyDigest: { type: Boolean, default: false },
    },
    appearance: {
      theme: {
        type: String,
        enum: ['light', 'dark', 'system'],
        default: 'light',
      },
      sidebarPref: {
        type: String,
        enum: ['expanded', 'collapsed'],
        default: 'expanded',
      },
      density: {
        type: String,
        enum: ['comfortable', 'compact'],
        default: 'comfortable',
      },
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const SystemSettings =
  mongoose.models.SystemSettings || mongoose.model('SystemSettings', systemSettingsSchema);
export default SystemSettings;
