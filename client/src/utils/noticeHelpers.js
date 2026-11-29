export const NOTICE_CATEGORIES = [
  'Academic',
  'Examination',
  'Events',
  'General',
  'Placement',
  'Emergency',
];

export const NOTICE_AUDIENCES = [
  'All',
  'Students',
  'Faculty',
  'Staff',
  'Specific Department',
];

export const NOTICE_PRIORITIES = ['Normal', 'Important', 'Urgent'];

export const NOTICE_STATUSES = ['Draft', 'Scheduled', 'Published', 'Expired'];

export const NOTICE_DEPARTMENTS = ['All Campus', 'CSE', 'ECE', 'IT', 'ME', 'Admin'];

export const TODAY_NOTICE_DATE = '2026-11-25';

export function getEffectiveNoticeStatus(notice, today = TODAY_NOTICE_DATE) {
  if (!notice) return 'Draft';
  if (notice.status === 'Expired') return 'Expired';
  if (notice.expiryDate && notice.expiryDate < today && notice.status !== 'Draft') {
    return 'Expired';
  }
  return notice.status;
}

export function isNoticeDisplayable(notice, today = TODAY_NOTICE_DATE) {
  return getEffectiveNoticeStatus(notice, today) === 'Published';
}

export const INITIAL_NOTICES = [
  {
    id: 'NTC-101',
    title: 'End-Semester Examination Timetable — Dec 2026',
    category: 'Examination',
    audience: 'Students',
    dept: 'All Campus',
    createdBy: 'Super Admin',
    publishDate: '2026-11-22',
    expiryDate: '2026-12-20',
    status: 'Published',
    priority: 'Urgent',
    pinned: true,
    attachmentName: 'dec_2026_exam_timetable.pdf',
    desc: 'Final theory and practical exam schedules for B.Tech Semesters III, V, and VII are now live on all campus display boards.',
  },
  {
    id: 'NTC-102',
    title: 'TCS & Infosys Campus Placement Drive Registration',
    category: 'Placement',
    audience: 'Students',
    dept: 'CSE',
    createdBy: 'Dr. Ananya Kulkarni',
    publishDate: '2026-11-21',
    expiryDate: '2026-12-05',
    status: 'Published',
    priority: 'Important',
    pinned: true,
    attachmentName: 'placement_eligibility_2026.pdf',
    desc: 'Eligible final-year CSE and IT students must complete their placement portal registration before 5:00 PM on Nov 30.',
  },
  {
    id: 'NTC-103',
    title: 'Annual TechFest 2026 Project Expo Call',
    category: 'Events',
    audience: 'All',
    dept: 'All Campus',
    createdBy: 'Prof. Vikram Nair',
    publishDate: '2026-11-28',
    expiryDate: '2026-12-18',
    status: 'Scheduled',
    priority: 'Normal',
    pinned: false,
    attachmentName: '',
    desc: 'Student teams can submit hardware and software prototypes for the annual inter-department TechFest showcase.',
  },
  {
    id: 'NTC-104',
    title: 'Faculty Research Grant Proposal Submission',
    category: 'Academic',
    audience: 'Faculty',
    dept: 'ECE',
    createdBy: 'Dr. Meera Iyer',
    publishDate: '2026-11-24',
    expiryDate: '2026-12-10',
    status: 'Draft',
    priority: 'Important',
    pinned: false,
    attachmentName: '',
    desc: 'Internal seed-funding proposals for 2027 lab equipment grants are due to the R&D cell.',
  },
  {
    id: 'NTC-105',
    title: 'Block E Power Maintenance & Lab Shutdown',
    category: 'Emergency',
    audience: 'Specific Department',
    dept: 'ME',
    createdBy: 'Super Admin',
    publishDate: '2026-11-20',
    expiryDate: '2026-11-25',
    status: 'Published',
    priority: 'Urgent',
    pinned: false,
    attachmentName: '',
    desc: 'Scheduled transformer maintenance in Block E from 2:00 PM to 5:00 PM. All CNC machines must be powered down.',
  },
  {
    id: 'NTC-106',
    title: 'Library Extended Hours During Mid-Terms',
    category: 'General',
    audience: 'Students',
    dept: 'All Campus',
    createdBy: 'Super Admin',
    publishDate: '2026-10-10',
    expiryDate: '2026-10-28',
    status: 'Expired',
    priority: 'Normal',
    pinned: false,
    attachmentName: '',
    desc: 'Central Library reading halls remained open until 11:00 PM during mid-semester examinations.',
  },
];
