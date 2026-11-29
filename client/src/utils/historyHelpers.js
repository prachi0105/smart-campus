export const HISTORY_EVENT_TYPES = [
  'Asset Created',
  'Asset Updated',
  'Asset Assigned',
  'Asset Transferred',
  'Asset Returned',
  'Maintenance Started',
  'Maintenance Completed',
  'Maintenance Rejected',
  'Asset Retired',
  'QR Generated',
  'QR Scanned',
];

export function getHistoryBadgeTone(type) {
  switch (type) {
    case 'Asset Created':
    case 'Maintenance Completed':
    case 'Asset Returned':
    case 'QR Generated':
      return 'success';
    case 'Asset Assigned':
    case 'Asset Updated':
    case 'QR Scanned':
      return 'info';
    case 'Asset Transferred':
      return 'primary';
    case 'Maintenance Started':
      return 'warning';
    case 'Maintenance Rejected':
    case 'Asset Retired':
      return 'error';
    default:
      return 'neutral';
  }
}

export function buildHistoryDedupeKey(event) {
  return [
    event.assetId || '',
    event.type || '',
    event.relatedId || '',
    event.prevValue || '',
    event.newValue || '',
    String(event.datetime || '').slice(0, 16),
  ].join('|');
}

export const INITIAL_HISTORY_EVENTS = [
  {
    id: 'ACT-9081',
    assetId: 'AST-2041',
    assetName: 'Dell Latitude Laptop',
    type: 'Asset Assigned',
    title: 'Asset Assigned',
    description: 'Assigned for AI & ML Lab Practical Sessions.',
    prevValue: 'Available (Store)',
    newValue: 'Assigned (Dr. Ananya Kulkarni)',
    dept: 'CSE',
    performedBy: 'Super Admin',
    date: '2026-11-24',
    datetime: '2026-11-24 10:15',
    relatedId: 'ASN-501',
    isSeed: true,
  },
  {
    id: 'ACT-9080',
    assetId: 'AST-2039',
    assetName: 'Epson Projector',
    type: 'Maintenance Started',
    title: 'Maintenance Started',
    description: 'Lamp flickering reported; moved to service bench.',
    prevValue: 'Assigned (Seminar 2)',
    newValue: 'Under Maintenance (Lamp)',
    dept: 'ECE',
    performedBy: 'Rajesh Verma',
    date: '2026-11-22',
    datetime: '2026-11-22 14:30',
    relatedId: 'MNT-412',
    isSeed: true,
  },
  {
    id: 'ACT-9079',
    assetId: 'AST-2037',
    assetName: 'Network Switch',
    type: 'Maintenance Completed',
    title: 'Maintenance Completed',
    description: 'Firmware patched and PoE ports verified.',
    prevValue: 'In Progress',
    newValue: 'Available (Verified)',
    dept: 'IT',
    performedBy: 'Suresh Iyer',
    date: '2026-11-19',
    datetime: '2026-11-19 16:45',
    relatedId: 'MNT-409',
    isSeed: true,
  },
  {
    id: 'ACT-9078',
    assetId: 'AST-2037',
    assetName: 'Network Switch',
    type: 'Asset Returned',
    title: 'Asset Returned',
    description: 'Returned in Good condition after workshop.',
    prevValue: 'Assigned (Workshop)',
    newValue: 'Available (Server Room B)',
    dept: 'IT',
    performedBy: 'Prof. Vikram Nair',
    date: '2026-11-10',
    datetime: '2026-11-10 11:20',
    relatedId: 'ASN-497',
    isSeed: true,
  },
  {
    id: 'ACT-9077',
    assetId: 'AST-2041',
    assetName: 'Dell Latitude Laptop',
    type: 'Asset Transferred',
    title: 'Asset Transferred',
    description: 'Departmental transfer approved by Super Admin.',
    prevValue: 'IT Cell',
    newValue: 'CSE (Lab 302)',
    dept: 'CSE',
    performedBy: 'Dr. Ananya Kulkarni',
    date: '2026-11-05',
    datetime: '2026-11-05 09:50',
    relatedId: '',
    isSeed: true,
  },
  {
    id: 'ACT-9076',
    assetId: 'AST-2036',
    assetName: 'Office Chair',
    type: 'Asset Retired',
    title: 'Asset Retired',
    description: 'Retired due to hydraulic cylinder failure.',
    prevValue: 'Needs Repair',
    newValue: 'Retired (Disposed)',
    dept: 'ME',
    performedBy: 'Super Admin',
    date: '2026-11-02',
    datetime: '2026-11-02 17:05',
    relatedId: 'MNT-407',
    isSeed: true,
  },
  {
    id: 'ACT-9075',
    assetId: 'AST-2039',
    assetName: 'Epson Projector',
    type: 'Asset Updated',
    title: 'Asset Updated',
    description: 'Warranty record updated after AMC renewal.',
    prevValue: 'Warranty: 2026-06',
    newValue: 'Extended: 2027-06',
    dept: 'ECE',
    performedBy: 'Rajesh Verma',
    date: '2026-10-28',
    datetime: '2026-10-28 12:10',
    relatedId: '',
    isSeed: true,
  },
  {
    id: 'ACT-9074',
    assetId: 'AST-2041',
    assetName: 'Dell Latitude Laptop',
    type: 'Asset Created',
    title: 'Asset Created',
    description: 'Initial asset registration and QR code generation.',
    prevValue: '—',
    newValue: 'Registered (New)',
    dept: 'CSE',
    performedBy: 'Super Admin',
    date: '2026-10-15',
    datetime: '2026-10-15 10:00',
    relatedId: '',
    isSeed: true,
  },
];
