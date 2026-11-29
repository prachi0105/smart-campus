import mongoose from 'mongoose';

export const ASSET_STATUSES = ['Available', 'Assigned', 'Under Maintenance', 'Damaged'];
export const ASSET_CONDITIONS = ['New', 'Good', 'Fair', 'Needs Repair'];
export const ASSET_CATEGORIES = [
  'Laptops',
  'Printers',
  'Projectors',
  'Desktops',
  'Networking',
  'Furniture',
  'Lab Instruments',
  'Display Screens',
  'Other',
];

const locationSchema = new mongoose.Schema(
  {
    building: {
      type: String,
      required: [true, 'Building name is required'],
      trim: true,
    },
    floor: {
      type: String,
      trim: true,
      default: '',
    },
    room: {
      type: String,
      required: [true, 'Room or lab location is required'],
      trim: true,
    },
  },
  { _id: false }
);

const assetSchema = new mongoose.Schema(
  {
    assetCode: {
      type: String,
      required: [true, 'Unique asset code is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, 'Asset name is required'],
      trim: true,
      maxlength: [160, 'Asset name cannot exceed 160 characters'],
    },
    category: {
      type: String,
      required: [true, 'Asset category is required'],
      enum: {
        values: ASSET_CATEGORIES,
        message: '{VALUE} is not a valid asset category',
      },
    },
    brand: {
      type: String,
      trim: true,
      default: '',
    },
    model: {
      type: String,
      trim: true,
      default: '',
    },
    serialNumber: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: [true, 'Department reference is required for an asset'],
    },
    location: {
      type: locationSchema,
      required: [true, 'Asset location (building and room/lab) is required'],
    },
    status: {
      type: String,
      required: true,
      enum: {
        values: ASSET_STATUSES,
        message: '{VALUE} is not a valid asset status',
      },
      default: 'Available',
    },
    condition: {
      type: String,
      enum: {
        values: ASSET_CONDITIONS,
        message: '{VALUE} is not a valid asset condition',
      },
      default: 'Good',
    },
    purchaseDate: {
      type: Date,
      default: null,
    },
    purchaseCost: {
      type: Number,
      min: [0, 'Purchase cost cannot be negative'],
      default: 0,
    },
    warrantyExpiry: {
      type: Date,
      default: null,
    },
    qrCodeData: {
      type: String,
      trim: true,
      default: '',
    },
    qrVersion: {
      type: Number,
      min: 1,
      default: 1,
    },
    lastScannedAt: {
      type: Date,
      default: null,
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    createdBy: {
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

assetSchema.index({ department: 1, status: 1 });
assetSchema.index({ category: 1, status: 1 });
assetSchema.index({ status: 1 });

export const Asset = mongoose.models.Asset || mongoose.model('Asset', assetSchema);
export default Asset;
