export function adaptAsset(doc = {}) {
  const deptCode = doc.department?.code || (typeof doc.department === 'string' ? doc.department : '') || '';
  const locStr =
    typeof doc.location === 'object'
      ? `${doc.location.building || ''} ${doc.location.room || ''}`.trim()
      : doc.location || '';

  return {
    ...doc,
    _id: doc._id || doc.id,
    id: doc._id || doc.assetCode || doc.id,
    assetCode: doc.assetCode || doc.id,
    name: doc.name || '',
    category: doc.category || 'Other',
    brand: doc.brand || '',
    model: doc.model || '',
    serial: doc.serialNumber || doc.serial || '',
    serialNumber: doc.serialNumber || doc.serial || '',
    dept: deptCode,
    department: doc.department,
    location: locStr,
    rawLocation: doc.location,
    status: doc.status || 'Available',
    condition: doc.condition || 'Good',
    cost: doc.purchaseCost ? `₹${Number(doc.purchaseCost).toLocaleString('en-IN')}` : doc.cost || '—',
    purchaseCost: doc.purchaseCost ?? 0,
    purchaseDate: doc.purchaseDate ? String(doc.purchaseDate).slice(0, 10) : '',
    warranty: doc.warrantyExpiry ? String(doc.warrantyExpiry).slice(0, 10) : doc.warranty || '',
    warrantyExpiry: doc.warrantyExpiry,
    qrCodeData: doc.qrCodeData || doc.assetCode || doc.id,
    description: doc.description || '',
    imageUrl: doc.imageUrl || '',
  };
}

export function adaptAssignment(doc = {}) {
  const deptCode = doc.department?.code || (typeof doc.department === 'string' ? doc.department : '') || '';
  const assetName = doc.asset?.name || doc.assetName || '';
  const assetId = doc.asset?._id || doc.asset?.assetCode || doc.assetId || '';
  const assignedTo = doc.assignedToUser?.name || doc.assignedTo || 'Department';
  const userId = doc.assignedToUser?._id || doc.userId || '';

  return {
    ...doc,
    _id: doc._id || doc.id,
    id: doc._id || doc.assignmentCode || doc.id,
    assignmentCode: doc.assignmentCode || doc.id,
    asset: doc.asset,
    assetName,
    assetId,
    assignType: doc.assignType || 'Faculty',
    assignedTo,
    userId,
    dept: deptCode,
    department: doc.department,
    assignedDate: doc.issueDate ? String(doc.issueDate).slice(0, 10) : doc.assignedDate || '',
    issueDate: doc.issueDate || doc.assignedDate,
    expectedReturn: doc.expectedReturnDate
      ? String(doc.expectedReturnDate).slice(0, 10)
      : doc.expectedReturn || '',
    expectedReturnDate: doc.expectedReturnDate || doc.expectedReturn,
    returnDate: doc.returnDate,
    status: doc.status || 'Active',
    purpose: doc.purpose || '',
    notes: doc.notes || '',
  };
}

export function adaptMaintenanceTicket(doc = {}) {
  const deptCode = doc.department?.code || (typeof doc.department === 'string' ? doc.department : '') || '';
  const assetName = doc.asset?.name || doc.assetName || '';
  const assetId = doc.asset?._id || doc.asset?.assetCode || doc.assetId || '';
  const reporterName = doc.reportedBy?.name || doc.reporter || 'Admin';
  const techName = doc.assignedTechnician?.name || doc.technician || 'Unassigned';
  const numericCost = doc.repairCost ?? doc.estimatedCost ?? 0;

  return {
    ...doc,
    _id: doc._id || doc.id,
    id: doc._id || doc.ticketCode || doc.id,
    ticketCode: doc.ticketCode || doc.id,
    asset: doc.asset,
    assetName,
    assetId,
    dept: deptCode,
    department: doc.department,
    issue: doc.issue || '',
    type: doc.type || 'Corrective',
    reportedDate: doc.reportedDate ? String(doc.reportedDate).slice(0, 10) : '',
    scheduledDate: doc.scheduledDate ? String(doc.scheduledDate).slice(0, 10) : '',
    completionDate: doc.completionDate ? String(doc.completionDate).slice(0, 10) : '',
    priority: doc.priority || 'Medium',
    status: doc.status || 'Pending',
    technician: techName,
    reporter: reporterName,
    reportedBy: doc.reportedBy,
    assignedTechnician: doc.assignedTechnician,
    estimatedCost: doc.estimatedCost ?? '',
    actualCost: doc.repairCost ?? doc.actualCost ?? '',
    cost: numericCost > 0 ? `₹${Number(numericCost).toLocaleString('en-IN')}` : '—',
    notes: doc.notes || '',
  };
}

export function adaptNotice(doc = {}) {
  const deptCode = doc.department?.code || (typeof doc.department === 'string' ? doc.department : '') || 'All Campus';
  const creatorName = doc.createdBy?.name || doc.createdBy || 'Super Admin';

  return {
    ...doc,
    _id: doc._id || doc.id,
    id: doc._id || doc.noticeCode || doc.id,
    noticeCode: doc.noticeCode || doc.id,
    title: doc.title || '',
    category: doc.category || 'General',
    priority: doc.priority || 'Normal',
    status: doc.status || 'Draft',
    audience: doc.audience || 'All',
    dept: deptCode,
    department: doc.department,
    createdBy: creatorName,
    publishDate: doc.publishDate ? String(doc.publishDate).slice(0, 10) : '',
    expiryDate: doc.expiryDate ? String(doc.expiryDate).slice(0, 10) : '',
    pinned: Boolean(doc.pinned),
    desc: doc.description || doc.desc || '',
    description: doc.description || doc.desc || '',
    attachmentName: doc.attachmentName || '',
    attachmentUrl: doc.attachmentUrl || '',
  };
}

export function adaptDisplayScreen(doc = {}) {
  const deptCode = doc.department?.code || (typeof doc.department === 'string' ? doc.department : '') || 'All Campus';
  const playlistItems = (doc.playlist || []).map((item, idx) => ({
    noticeId: item.noticeId?._id || item.noticeId || '',
    durationSeconds: item.durationSeconds || 15,
    order: item.order || idx + 1,
    notice: typeof item.noticeId === 'object' ? adaptNotice(item.noticeId) : null,
  }));

  return {
    ...doc,
    _id: doc._id || doc.id,
    id: doc._id || doc.screenCode || doc.id,
    screenCode: doc.screenCode || doc.id,
    name: doc.name || '',
    building: doc.building || '',
    dept: deptCode,
    department: doc.department,
    floor: doc.floor || '',
    location: doc.location || '',
    type: doc.type || 'Smart TV',
    orientation: doc.orientation || 'Landscape',
    resolution: doc.resolution || '1920x1080 (FHD)',
    status: doc.status || 'Online',
    schedule: doc.schedule || '08:00 AM – 08:00 PM',
    description: doc.description || '',
    playlist: doc.playlistName || 'Campus Feed',
    assignedNotices: playlistItems,
  };
}

export function adaptNotification(doc = {}) {
  const now = new Date(doc.createdAt || Date.now());
  const timeLabel = `${now.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })} · ${now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;

  return {
    ...doc,
    _id: doc._id || doc.id,
    id: doc._id || doc.id,
    title: doc.title || '',
    desc: doc.message || doc.desc || '',
    message: doc.message || doc.desc || '',
    category: doc.category || 'System Alerts',
    priority: doc.priority || 'Medium',
    time: timeLabel,
    createdAt: doc.createdAt,
    read: Boolean(doc.isRead ?? doc.read),
    isRead: Boolean(doc.isRead ?? doc.read),
    relatedId: doc.relatedEntityId || doc.relatedId || '',
    relatedRoute: doc.relatedRoute || '/notifications',
  };
}

export function adaptDepartment(doc = {}) {
  const hodName = doc.hod?.name || doc.hod || 'Unassigned';
  const hodContact = doc.hod?.email ? `${doc.hod.email}${doc.building ? ' · ' + doc.building : ''}` : '';

  return {
    ...doc,
    _id: doc._id || doc.id,
    id: doc._id || doc.code || doc.id,
    code: doc.code || doc.id,
    name: doc.name || '',
    icon: doc.icon || 'domain',
    hod: hodName,
    hodUser: doc.hod,
    hodContact: hodContact || doc.hodContact || '',
    building: doc.building || '',
    floor: doc.floor || '',
    status: doc.status || 'Active',
    description: doc.description || '',
  };
}

export function adaptUser(doc = {}) {
  const rawDepartment =
    typeof doc.department === 'object' && doc.department !== null ? doc.department : null;
  const deptCode =
    rawDepartment?.code || (typeof doc.department === 'string' ? doc.department : '') || '';
  const departmentId =
    rawDepartment?._id || (typeof doc.department === 'string' ? doc.department : '') || '';
  const initials = (doc.name || '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('') || 'U';
  const roleToneMap = {
    'Super Admin': 'primary',
    'Department Admin': 'info',
    Faculty: 'primary',
    Student: 'neutral',
  };

  return {
    ...doc,
    _id: doc._id || doc.id,
    id: doc._id || doc.userCode || doc.id,
    userCode: doc.userCode || doc.id,
    name: doc.name || '',
    email: doc.email || '',
    role: doc.role || 'Student',
    roleTone: roleToneMap[doc.role] || 'neutral',
    dept: deptCode,
    department: doc.department,
    rawDepartment,
    departmentId,
    phone: doc.phone || '',
    status: doc.status || 'Active',
    assignedAssets: doc.assignedAssets ?? 0,
    initials,
    avatarTone: 'bg-light-primary-container text-light-on-primary-container',
  };
}

export function adaptHistoryEvent(doc = {}) {
  const occurred = new Date(doc.occurredAt || doc.createdAt || Date.now());
  const dateStr = occurred.toISOString().slice(0, 10);
  const timeStr = occurred.toTimeString().slice(0, 5);
  const deptCode = doc.department?.code || (typeof doc.department === 'string' ? doc.department : '') || '';

  return {
    ...doc,
    _id: doc._id || doc.id,
    id: doc._id || doc.eventCode || doc.id,
    assetId: doc.asset?._id || doc.asset?.assetCode || doc.assetId || '',
    assetName: doc.asset?.name || doc.assetName || 'Asset',
    type: doc.action || doc.type || 'Asset Updated',
    action: doc.action || doc.type || 'Asset Updated',
    title: doc.action || doc.title || 'Asset Updated',
    description: doc.description || '',
    prevValue: doc.previousValue ?? doc.prevValue ?? '—',
    newValue: doc.newValue ?? '—',
    dept: deptCode,
    department: doc.department,
    performedBy: doc.actor?.name || doc.performedBy || 'System',
    date: dateStr,
    datetime: `${dateStr} ${timeStr}`,
    relatedId: doc.relatedEntityId || doc.relatedId || '',
  };
}
