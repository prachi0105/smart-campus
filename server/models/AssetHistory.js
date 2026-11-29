import mongoose from 'mongoose';

export const HISTORY_ACTIONS = [
  'Asset Created',
  'Asset Updated',
  'Asset Assigned',
  'Asset Transferred',
  'Asset Returned',
  'Maintenance Started',
  'Maintenance Completed',
  'Maintenance Rejected',
  'Asset Damaged',
  'QR Generated',
  'QR Scanned',
];

const assetHistorySchema = new mongoose.Schema(
  {
    eventCode: {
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
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Actor user reference is required'],
    },
    action: {
      type: String,
      required: [true, 'History action is required'],
      enum: {
        values: HISTORY_ACTIONS,
        message: '{VALUE} is not a valid asset history action',
      },
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    previousValue: {
      type: String,
      trim: true,
      default: '',
    },
    newValue: {
      type: String,
      trim: true,
      default: '',
    },
    relatedEntityType: {
      type: String,
      enum: ['Asset', 'Assignment', 'MaintenanceTicket', 'QR', null],
      default: null,
    },
    relatedEntityId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    occurredAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

assetHistorySchema.index({ asset: 1, occurredAt: -1 });
assetHistorySchema.index({ actor: 1, occurredAt: -1 });
assetHistorySchema.index({ action: 1, occurredAt: -1 });
assetHistorySchema.index({ department: 1, occurredAt: -1 });

export const AssetHistory =
  mongoose.models.AssetHistory || mongoose.model('AssetHistory', assetHistorySchema);
export default AssetHistory;
