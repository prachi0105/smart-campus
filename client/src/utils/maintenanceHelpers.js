export const MAINTENANCE_TYPES = ['Preventive', 'Corrective', 'Emergency'];

export const MAINTENANCE_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];

export const MAINTENANCE_STATUSES = [
  'Pending',
  'Approved',
  'In Progress',
  'Completed',
  'Rejected',
];

export const ACTIVE_MAINTENANCE_STATUSES = ['Pending', 'Approved', 'In Progress'];

export const ALLOWED_MAINT_TRANSITIONS = {
  Pending: ['Pending', 'Approved', 'In Progress', 'Completed', 'Rejected'],
  Approved: ['Approved', 'In Progress', 'Completed', 'Rejected'],
  'In Progress': ['In Progress', 'Completed', 'Rejected'],
  Completed: ['Completed'],
  Rejected: ['Rejected'],
};

export function isValidMaintenanceTransition(fromStatus, toStatus) {
  const allowed = ALLOWED_MAINT_TRANSITIONS[fromStatus] || [];
  return allowed.includes(toStatus);
}

export const MAINTENANCE_TECHNICIANS = [
  'Unassigned',
  'Rajesh Verma',
  'Suresh Iyer',
  'Manoj Patil',
  'Karthik Rao',
  'Deepak Sharma',
];

export function formatMaintenanceCost(value) {
  if (value === undefined || value === null || value === '' || value === '—') {
    return '—';
  }
  const numeric = Number(String(value).replace(/[^\d.]/g, ''));
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return '—';
  }
  return `₹${numeric.toLocaleString('en-IN')}`;
}

export const INITIAL_MAINTENANCE_REQUESTS = [
  {
    id: 'MNT-412',
    assetName: 'Epson Projector',
    assetId: 'AST-2039',
    dept: 'ECE',
    issue: 'Lamp flickering during lectures',
    type: 'Corrective',
    reportedDate: '2026-11-22',
    scheduledDate: '2026-11-24',
    priority: 'Critical',
    technician: 'Rajesh Verma',
    status: 'In Progress',
    reporter: 'Dr. Meera Iyer',
    estimatedCost: '4500',
    actualCost: '4500',
    cost: '₹4,500',
    completionDate: '',
    notes: 'Replacement lamp ordered from Epson service center.',
    history: [
      '2026-11-22 — Lamp flickering reported',
      '2026-06-10 — Routine filter cleaning (₹600)',
    ],
  },
  {
    id: 'MNT-411',
    assetName: 'HP LaserJet Printer',
    assetId: 'AST-2040',
    dept: 'Admin',
    issue: 'Paper jam in tray 2',
    type: 'Corrective',
    reportedDate: '2026-11-21',
    scheduledDate: '2026-11-23',
    priority: 'High',
    technician: 'Suresh Iyer',
    status: 'Approved',
    reporter: 'Admin Desk',
    estimatedCost: '1200',
    actualCost: '',
    cost: '₹1,200',
    completionDate: '',
    notes: 'Pickup roller kit scheduled for replacement.',
    history: [
      '2026-11-21 — Tray 2 jam logged',
      '2026-08-14 — Toner & drum service',
    ],
  },
  {
    id: 'MNT-410',
    assetName: 'Dell Latitude Laptop',
    assetId: 'AST-2041',
    dept: 'CSE',
    issue: 'Battery draining rapidly',
    type: 'Corrective',
    reportedDate: '2026-11-20',
    scheduledDate: '2026-11-25',
    priority: 'Medium',
    technician: 'Unassigned',
    status: 'Pending',
    reporter: 'Dr. Ananya Kulkarni',
    estimatedCost: '',
    actualCost: '',
    cost: '—',
    completionDate: '',
    notes: 'Awaiting technician assignment.',
    history: ['2026-11-20 — Battery health at 41%'],
  },
  {
    id: 'MNT-409',
    assetName: 'Network Switch',
    assetId: 'AST-2037',
    dept: 'IT',
    issue: 'Port 14–16 PoE drop',
    type: 'Emergency',
    reportedDate: '2026-11-18',
    scheduledDate: '2026-11-18',
    priority: 'High',
    technician: 'Suresh Iyer',
    status: 'Completed',
    reporter: 'Prof. Vikram Nair',
    estimatedCost: '2800',
    actualCost: '2800',
    cost: '₹2,800',
    completionDate: '2026-11-19',
    notes: 'Firmware patched and PoE power budget reset.',
    history: [
      '2026-11-19 — Completed & verified',
      '2026-11-18 — PoE drop reported',
    ],
  },
  {
    id: 'MNT-408',
    assetName: 'BenQ Smart Projector',
    assetId: 'AST-2034',
    dept: 'CSE',
    issue: 'Cooling fan noise during class',
    type: 'Preventive',
    reportedDate: '2026-11-16',
    scheduledDate: '2026-11-16',
    priority: 'Low',
    technician: 'Manoj Patil',
    status: 'Completed',
    reporter: 'Prof. Sanjay Patil',
    estimatedCost: '3100',
    actualCost: '3100',
    cost: '₹3,100',
    completionDate: '2026-11-17',
    notes: 'Intake vent cleaned and cooling fan lubricated.',
    history: ['2026-11-17 — Completed'],
  },
  {
    id: 'MNT-407',
    assetName: 'Office Chair',
    assetId: 'AST-2036',
    dept: 'ME',
    issue: 'Broken hydraulic cylinder',
    type: 'Corrective',
    reportedDate: '2026-11-12',
    scheduledDate: '2026-11-13',
    priority: 'Low',
    technician: 'Unassigned',
    status: 'Rejected',
    reporter: 'Faculty Room W2',
    estimatedCost: '',
    actualCost: '',
    cost: '—',
    completionDate: '',
    notes: 'Asset marked for retirement instead of repair.',
    history: ['2026-11-12 — Rejected (cost exceeds replacement threshold)'],
  },
];

export const INITIAL_PREVENTIVE_SCHEDULES = [
  {
    id: 'PM-01',
    title: 'HVAC Chiller #2',
    badge: 'Tomorrow',
    badgeTone: 'warning',
    dept: 'Facilities • Block A',
    frequency: 'Quarterly Inspection',
    technician: 'Rajesh Verma',
    lastChecked: '2026-08-25',
  },
  {
    id: 'PM-02',
    title: 'Campus Backup Generator',
    badge: 'In 3 Days',
    badgeTone: 'info',
    dept: 'Electrical • Utility Yard',
    frequency: 'Monthly Load Test',
    technician: 'Manoj Patil',
    lastChecked: '2026-10-28',
  },
  {
    id: 'PM-03',
    title: 'Fire Suppression Panel',
    badge: 'Next Week',
    badgeTone: 'neutral',
    dept: 'Safety • All Blocks',
    frequency: 'Bi-Annual Audit',
    technician: 'Suresh Iyer',
    lastChecked: '2026-05-30',
  },
  {
    id: 'PM-04',
    title: 'Lab Biosafety Cabinet',
    badge: 'Dec 04',
    badgeTone: 'success',
    dept: 'Biotech • Lab 102',
    frequency: 'HEPA Calibration',
    technician: 'Karthik Rao',
    lastChecked: '2026-06-04',
  },
];
