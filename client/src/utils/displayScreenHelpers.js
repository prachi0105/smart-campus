import { TODAY_NOTICE_DATE, isNoticeDisplayable } from './noticeHelpers';

export const SCREEN_BUILDINGS = [
  'Main Academic Block',
  'CS & IT Block',
  'Central Library',
  'Admin & Placement Block',
  'Student Center',
];

export const SCREEN_TYPES = [
  'Smart TV',
  'LED Wall',
  'Interactive Kiosk',
  'Corridor Display',
];

export const SCREEN_ORIENTATIONS = ['Landscape', 'Portrait'];

export const SCREEN_RESOLUTIONS = [
  '3840x2160 (4K)',
  '1920x1080 (FHD)',
  '1080x1920 (Portrait)',
];

export const SCREEN_STATUSES = ['Online', 'Offline', 'Maintenance', 'Disabled'];

export const INITIAL_PLAYLISTS = [
  { id: 'PL-01', name: 'Academic & Exam Essentials', durationSeconds: 15 },
  { id: 'PL-02', name: 'Placement & Career Feed', durationSeconds: 12 },
  { id: 'PL-03', name: 'Campus Events & TechFest', durationSeconds: 18 },
  { id: 'PL-04', name: 'Library & General Info', durationSeconds: 20 },
];

export function getActiveNoticesForScreen(screen, notices, today = TODAY_NOTICE_DATE) {
  if (!screen || !Array.isArray(screen.assignedNotices)) return [];
  const sorted = [...screen.assignedNotices].sort((a, b) => (a.order || 0) - (b.order || 0));

  return sorted
    .map((assignment) => {
      const notice = notices.find((n) => n.id === assignment.noticeId);
      if (!notice || !isNoticeDisplayable(notice, today)) return null;
      return {
        ...notice,
        durationSeconds: assignment.durationSeconds || 15,
        order: assignment.order || 1,
      };
    })
    .filter(Boolean);
}

export const INITIAL_DISPLAY_SCREENS = [
  {
    id: 'SCR-001',
    name: 'Main Lobby Display',
    building: 'Main Academic Block',
    dept: 'Admin',
    floor: 'Ground Floor',
    location: 'Ground Floor Lobby',
    type: 'LED Wall',
    orientation: 'Landscape',
    resolution: '3840x2160 (4K)',
    status: 'Online',
    playlist: 'Academic & Exam Essentials',
    schedule: '07:00 AM – 08:00 PM',
    startDate: '2026-11-22',
    endDate: '2026-12-20',
    lastActive: 'Just now',
    description: 'Primary 4K LED wall at the Main Academic Block reception.',
    assignedNotices: [
      { noticeId: 'NTC-101', durationSeconds: 15, order: 1 },
      { noticeId: 'NTC-105', durationSeconds: 12, order: 2 },
    ],
    activity: [
      '24 Nov 10:30 AM — Heartbeat verified (4K 60Hz)',
      '22 Nov 09:15 AM — Assigned Academic & Exam Essentials playlist',
    ],
  },
  {
    id: 'SCR-002',
    name: 'CS Dept Corridor Board',
    building: 'CS & IT Block',
    dept: 'CSE',
    floor: '2nd Floor',
    location: '2nd Floor Wing A',
    type: 'Smart TV',
    orientation: 'Landscape',
    resolution: '1920x1080 (FHD)',
    status: 'Online',
    playlist: 'Placement & Career Feed',
    schedule: '08:00 AM – 06:30 PM',
    startDate: '2026-11-21',
    endDate: '2026-12-05',
    lastActive: '2 mins ago',
    description: 'Corridor Smart TV outside AI & ML Lab 302.',
    assignedNotices: [
      { noticeId: 'NTC-102', durationSeconds: 15, order: 1 },
      { noticeId: 'NTC-101', durationSeconds: 12, order: 2 },
    ],
    activity: [
      '24 Nov 10:40 AM — Synced placement drive notice',
      '21 Nov 11:00 AM — Playlist updated by Dr. Ananya Kulkarni',
    ],
  },
  {
    id: 'SCR-003',
    name: 'Central Library Kiosk',
    building: 'Central Library',
    dept: 'All Campus',
    floor: 'Ground Floor',
    location: 'Reading Hall Entrance',
    type: 'Interactive Kiosk',
    orientation: 'Portrait',
    resolution: '1080x1920 (Portrait)',
    status: 'Online',
    playlist: 'Library & General Info',
    schedule: '08:00 AM – 10:00 PM',
    startDate: '2026-11-15',
    endDate: '2026-12-15',
    lastActive: '1 min ago',
    description: 'Portrait touch kiosk at Central Library entrance.',
    assignedNotices: [
      { noticeId: 'NTC-106', durationSeconds: 15, order: 1 },
    ],
    activity: [
      '24 Nov 10:41 AM — Kiosk touch service healthy',
      '18 Nov 09:00 AM — Extended hours banner activated',
    ],
  },
  {
    id: 'SCR-004',
    name: 'Placement Cell Digital Board',
    building: 'Admin & Placement Block',
    dept: 'IT',
    floor: '1st Floor',
    location: '1st Floor Reception',
    type: 'Smart TV',
    orientation: 'Landscape',
    resolution: '1920x1080 (FHD)',
    status: 'Offline',
    playlist: 'Placement & Career Feed',
    schedule: '09:00 AM – 06:00 PM',
    startDate: '2026-11-20',
    endDate: '2026-12-18',
    lastActive: '3 hrs ago',
    description: 'Placement briefing display outside Interview Room 1.',
    assignedNotices: [
      { noticeId: 'NTC-102', durationSeconds: 15, order: 1 },
    ],
    activity: [
      '24 Nov 07:35 AM — Network heartbeat lost (Switch Port 12)',
      '20 Nov 02:10 PM — Placement notice queued',
    ],
  },
  {
    id: 'SCR-005',
    name: 'Auditorium Foyer Screen',
    building: 'Student Center',
    dept: 'All Campus',
    floor: 'Ground Floor',
    location: 'Main Auditorium Entrance',
    type: 'LED Wall',
    orientation: 'Landscape',
    resolution: '3840x2160 (4K)',
    status: 'Maintenance',
    playlist: 'Campus Events & TechFest',
    schedule: '08:00 AM – 09:00 PM',
    startDate: '2026-11-24',
    endDate: '2026-12-18',
    lastActive: 'Yesterday, 18:40',
    description: 'Auditorium foyer LED wall undergoing calibration.',
    assignedNotices: [],
    activity: [
      '23 Nov 06:40 PM — Placed in Maintenance mode',
      '22 Nov 04:00 PM — Display controller diagnostic logged',
    ],
  },
  {
    id: 'SCR-006',
    name: 'ECE Lab Block Display',
    building: 'Main Academic Block',
    dept: 'ECE',
    floor: '3rd Floor',
    location: '3rd Floor Corridor',
    type: 'Corridor Display',
    orientation: 'Landscape',
    resolution: '1920x1080 (FHD)',
    status: 'Online',
    playlist: 'Academic & Exam Essentials',
    schedule: '08:30 AM – 06:00 PM',
    startDate: '2026-11-24',
    endDate: '2026-12-10',
    lastActive: 'Just now',
    description: 'ECE department corridor display outside VLSI Lab.',
    assignedNotices: [
      { noticeId: 'NTC-101', durationSeconds: 15, order: 1 },
    ],
    activity: [
      '24 Nov 10:39 AM — Broadcasting live',
      '24 Nov 08:30 AM — Auto wake-on-LAN succeeded',
    ],
  },
];
