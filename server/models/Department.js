import mongoose from 'mongoose';

const departmentSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, 'Department code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: [16, 'Department code cannot exceed 16 characters'],
    },
    name: {
      type: String,
      required: [true, 'Department name is required'],
      unique: true,
      trim: true,
      maxlength: [120, 'Department name cannot exceed 120 characters'],
    },
    icon: {
      type: String,
      trim: true,
      default: 'domain',
    },
    hod: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    building: {
      type: String,
      trim: true,
      default: '',
    },
    floor: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: {
        values: ['Active', 'Inactive'],
        message: '{VALUE} is not a valid department status',
      },
      default: 'Active',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    programs: {
      type: [String],
      default: ['B.Tech'],
    },
    branches: {
      type: [String],
      default: [],
    },
    totalSemesters: {
      type: Number,
      min: 1,
      max: 12,
      default: 8,
    },
    sections: {
      type: [String],
      default: ['A', 'B'],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

departmentSchema.index({ status: 1 });

export const Department =
  mongoose.models.Department || mongoose.model('Department', departmentSchema);
export default Department;
