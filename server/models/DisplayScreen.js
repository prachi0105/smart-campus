import mongoose from 'mongoose';

export const SCREEN_TYPES = ['Smart TV', 'LED Wall', 'Interactive Kiosk', 'Corridor Display'];
export const SCREEN_ORIENTATIONS = ['Landscape', 'Portrait'];
export const SCREEN_RESOLUTIONS = [
  '3840x2160 (4K)',
  '1920x1080 (FHD)',
  '1080x1920 (Portrait)',
];
export const SCREEN_STATUSES = ['Online', 'Offline', 'Maintenance', 'Disabled'];

const playlistItemSchema = new mongoose.Schema(
  {
    noticeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Notice',
      required: [true, 'Playlist item must reference a Notice document'],
    },
    durationSeconds: {
      type: Number,
      required: true,
      min: [3, 'Display duration must be at least 3 seconds'],
      max: [300, 'Display duration cannot exceed 300 seconds'],
      default: 15,
    },
    order: {
      type: Number,
      required: true,
      min: [1, 'Playlist order must be at least 1'],
    },
  },
  { _id: false }
);

const displayScreenSchema = new mongoose.Schema(
  {
    screenCode: {
      type: String,
      required: [true, 'Unique screen code is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, 'Display screen name is required'],
      trim: true,
    },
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
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null, // null indicates shared/All Campus screen
    },
    type: {
      type: String,
      enum: {
        values: SCREEN_TYPES,
        message: '{VALUE} is not a valid screen type',
      },
      default: 'Smart TV',
    },
    orientation: {
      type: String,
      enum: {
        values: SCREEN_ORIENTATIONS,
        message: '{VALUE} is not a valid screen orientation',
      },
      default: 'Landscape',
    },
    resolution: {
      type: String,
      enum: {
        values: SCREEN_RESOLUTIONS,
        message: '{VALUE} is not a valid screen resolution',
      },
      default: '1920x1080 (FHD)',
    },
    status: {
      type: String,
      enum: {
        values: SCREEN_STATUSES,
        message: '{VALUE} is not a valid screen status',
      },
      default: 'Online',
    },
    schedule: {
      type: String,
      trim: true,
      default: '08:00 AM – 08:00 PM',
    },
    lastHeartbeatAt: {
      type: Date,
      default: null,
    },
    playlist: {
      type: [playlistItemSchema],
      default: [],
      validate: {
        validator(items) {
          const seenNoticeIds = new Set();
          for (const item of items) {
            const key = String(item.noticeId);
            if (seenNoticeIds.has(key)) return false;
            seenNoticeIds.add(key);
          }
          return true;
        },
        message: 'Playlist cannot contain duplicate noticeId entries on the same screen',
      },
    },
    description: {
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

displayScreenSchema.index({ status: 1 });
displayScreenSchema.index({ department: 1 });
displayScreenSchema.index({ 'playlist.noticeId': 1 });

export const DisplayScreen =
  mongoose.models.DisplayScreen || mongoose.model('DisplayScreen', displayScreenSchema);
export default DisplayScreen;
