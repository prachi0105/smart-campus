import mongoose from 'mongoose';

export const MAINTENANCE_TYPES = ['Preventive', 'Corrective', 'Emergency'];
export const MAINTENANCE_PRIORITIES = ['High', 'Medium', 'Low'];
export const MAINTENANCE_STATUSES = [
  'Pending',
  'Approved',
  'In Progress',
  'Completed',
  'Rejected',
];

const maintenanceTicketSchema = new mongoose.Schema(
  {
    ticketCode: {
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
      required: [true, 'Department reference is required'],
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Reporter user reference is required'],
    },
    assignedTechnician: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    issue: {
      type: String,
      required: [true, 'Issue description is required'],
      trim: true,
    },
    type: {
      type: String,
      enum: {
        values: MAINTENANCE_TYPES,
        message: '{VALUE} is not a valid maintenance type',
      },
      default: 'Corrective',
    },
    priority: {
      type: String,
      required: true,
      enum: {
        values: MAINTENANCE_PRIORITIES,
        message: '{VALUE} is not a valid maintenance priority',
      },
      default: 'Medium',
    },
    status: {
      type: String,
      required: true,
      enum: {
        values: MAINTENANCE_STATUSES,
        message: '{VALUE} is not a valid maintenance status',
      },
      default: 'Pending',
    },
    reportedDate: {
      type: Date,
      default: Date.now,
    },
    scheduledDate: {
      type: Date,
      default: null,
    },
    completionDate: {
      type: Date,
      default: null,
    },
    estimatedCost: {
      type: Number,
      min: [0, 'Estimated cost cannot be negative'],
      default: 0,
    },
    repairCost: {
      type: Number,
      min: [0, 'Repair cost cannot be negative'],
      default: 0,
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

maintenanceTicketSchema.index({ asset: 1, status: 1 });
maintenanceTicketSchema.index({ department: 1, status: 1 });
maintenanceTicketSchema.index({ priority: 1, status: 1 });
maintenanceTicketSchema.index({ assignedTechnician: 1, status: 1 });
maintenanceTicketSchema.index({ reportedDate: -1 });

export const MaintenanceTicket =
  mongoose.models.MaintenanceTicket ||
  mongoose.model('MaintenanceTicket', maintenanceTicketSchema);
export default MaintenanceTicket;
