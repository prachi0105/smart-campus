export const NOTIFICATION_CATEGORIES = [
  'Urgent Alert',
  'Academic',
  'Department Announcement',
  'Placement & Internship',
  'Examination',
  'Attendance',
  'Events & Workshops',
  'General',
  'Maintenance',
  'Asset Alerts',
  'Maintenance Updates',
  'Assignment Alerts',
  'Notice Updates',
  'System Alerts',
  'User Activities',
];

export const COMPOSER_NOTIFICATION_CATEGORIES = [
  'Urgent Alert',
  'Academic',
  'Department Announcement',
  'Placement & Internship',
  'Examination',
  'Attendance',
  'Events & Workshops',
  'General',
  'Maintenance',
];

export const NOTIFICATION_PRIORITIES = ['Critical', 'High', 'Normal', 'Low'];

export function getNotificationCategoryMeta(category) {
  switch (category) {
    case 'Urgent Alert':
    case 'System Alerts':
      return {
        icon: 'campaign',
        cls: 'bg-light-error-container text-light-on-error-container',
      };
    case 'Academic':
    case 'Examination':
    case 'Attendance':
      return {
        icon: 'school',
        cls: 'bg-light-primary-container text-light-on-primary-container',
      };
    case 'Placement & Internship':
      return {
        icon: 'work',
        cls: 'bg-success-container text-on-success-container',
      };
    case 'Department Announcement':
    case 'Notice Updates':
      return {
        icon: 'apartment',
        cls: 'bg-info-container text-on-info-container',
      };
    case 'Maintenance':
    case 'Maintenance Updates':
      return {
        icon: 'build',
        cls: 'bg-warning-container text-on-warning-container',
      };
    case 'Asset Alerts':
      return {
        icon: 'inventory_2',
        cls: 'bg-light-primary-container text-light-on-primary-container',
      };
    case 'Assignment Alerts':
      return {
        icon: 'assignment_ind',
        cls: 'bg-info-container text-on-info-container',
      };
    default:
      return {
        icon: 'notifications',
        cls: 'bg-light-surface-container text-light-on-surface-variant',
      };
  }
}

export const INITIAL_NOTIFICATIONS = [
  {
    id: 'NTF-001',
    title: 'Critical Maintenance Escalated: Epson Projector',
    desc: 'Epson EB-X51 Projector (AST-2039) reported lamp power failure ahead of lectures.',
    category: 'Maintenance Updates',
    priority: 'Critical',
    time: '24 Nov 2026 · 10:35 AM',
    createdAt: '2026-11-24T10:35:00',
    read: false,
    relatedId: 'MNT-412',
    relatedRoute: '/maintenance',
  },
  {
    id: 'NTF-002',
    title: 'Placement Cell Display Screen Went Offline',
    desc: 'Display screen SCR-004 in Admin & Placement Block lost network heartbeat on Switch Port 12.',
    category: 'System Alerts',
    priority: 'High',
    time: '24 Nov 2026 · 09:50 AM',
    createdAt: '2026-11-24T09:50:00',
    read: false,
    relatedId: 'SCR-004',
    relatedRoute: '/display-screens',
  },
  {
    id: 'NTF-003',
    title: 'Overdue Asset Returns Flagged in ECE & ME Dept',
    desc: 'Epson Projector (AST-2039) and CAD Workstation assignments have passed their expected return date.',
    category: 'Assignment Alerts',
    priority: 'High',
    time: '24 Nov 2026 · 09:12 AM',
    createdAt: '2026-11-24T09:12:00',
    read: false,
    relatedId: 'ASN-500',
    relatedRoute: '/assignments',
  },
  {
    id: 'NTF-004',
    title: 'End-Semester Exam Notice Published to Campus Screens',
    desc: 'Notice "End-Semester Examination Timetable — Dec 2026" (NTC-101) is now live on display boards.',
    category: 'Notice Updates',
    priority: 'Medium',
    time: '24 Nov 2026 · 08:40 AM',
    createdAt: '2026-11-24T08:40:00',
    read: false,
    relatedId: 'NTC-101',
    relatedRoute: '/notices',
  },
  {
    id: 'NTF-005',
    title: 'New Asset Registered: Dell Latitude Laptop',
    desc: 'Asset AST-2041 added to CSE AI & ML Lab inventory with QR code label.',
    category: 'Asset Alerts',
    priority: 'Low',
    time: '23 Nov 2026 · 05:15 PM',
    createdAt: '2026-11-23T17:15:00',
    read: true,
    relatedId: 'AST-2041',
    relatedRoute: '/assets',
  },
  {
    id: 'NTF-006',
    title: 'New Department Coordinator Account Created',
    desc: 'Prof. Vikram Nair (IT Dept) was granted Department Admin permissions by Super Admin.',
    category: 'User Activities',
    priority: 'Low',
    time: '23 Nov 2026 · 03:20 PM',
    createdAt: '2026-11-23T15:20:00',
    read: true,
    relatedId: 'USR-1039',
    relatedRoute: '/users',
  },
  {
    id: 'NTF-007',
    title: 'Maintenance Completed: Network Switch (AST-2037)',
    desc: 'Technician Suresh Iyer closed service ticket MNT-409 with firmware patch and PoE reset.',
    category: 'Maintenance Updates',
    priority: 'Medium',
    time: '23 Nov 2026 · 01:05 PM',
    createdAt: '2026-11-23T13:05:00',
    read: true,
    relatedId: 'MNT-409',
    relatedRoute: '/maintenance',
  },
  {
    id: 'NTF-008',
    title: 'Asset Returned: Network Switch (ASN-497)',
    desc: 'Prof. Vikram Nair returned Cisco Catalyst 2960X to Server Room B in Good condition.',
    category: 'Asset Alerts',
    priority: 'Medium',
    time: '22 Nov 2026 · 04:45 PM',
    createdAt: '2026-11-22T16:45:00',
    read: true,
    relatedId: 'ASN-497',
    relatedRoute: '/assignments',
  },
];
