import { isNoticeDisplayable } from './noticeHelpers';

export const SUGGESTED_PROMPTS = [
  'How many assets are available?',
  'Which assets are under maintenance?',
  'Show overdue asset returns.',
  'How many maintenance requests are pending?',
  'Which department has the most assets?',
  'Show recently published notices.',
  'What is the current status of display screens?',
  'Give me a campus summary.',
];

const OBJECT_ID_REGEX = /^[a-f0-9]{24}$/i;

function isObjectId(val) {
  return typeof val === 'string' && OBJECT_ID_REGEX.test(val.trim());
}

function safeDisplayCode(primary, fallback) {
  if (primary && !isObjectId(String(primary))) return String(primary);
  if (fallback && !isObjectId(String(fallback))) return String(fallback);
  return '';
}

function formatReadableDate(value) {
  if (!value) return 'N/A';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function inferTopicFromText(text = '') {
  const q = String(text).toLowerCase();
  if (q.includes('placement') || q.includes('internship') || q.includes('hiring') || q.includes('job') || q.includes('drive')) {
    return 'placements';
  }
  if (q.includes('overdue')) return 'overdue_assignments';
  if (q.includes('maintenance') || q.includes('repair') || q.includes('ticket')) {
    return q.includes('request') || q.includes('ticket') || q.includes('pending')
      ? 'maintenance_requests'
      : 'maintenance_assets';
  }
  if (q.includes('available')) return 'available_assets';
  if (q.includes('assigned') || q.includes('assignment')) return 'assignments';
  if (q.includes('notice') || q.includes('announcement')) return 'notices';
  if (q.includes('screen') || q.includes('display') || q.includes('signage')) return 'screens';
  if (q.includes('department') || q.includes('dept')) return 'departments';
  if (q.includes('notification') || q.includes('alert') || q.includes('unread')) return 'notifications';
  if (q.includes('summary') || q.includes('overview')) return 'summary';
  return null;
}

function isFollowUpDetailQuery(q) {
  return (
    /^(which ones|show them|list them|what are they|details|show details|more details|tell me more|give me details)\??$/i.test(
      q
    ) ||
    q.includes('which ones') ||
    q.includes('show those') ||
    q.includes('list those')
  );
}

/**
 * Formats the personalized AI Assistant greeting based on the user's role.
 */
export function formatAssistantGreeting(currentUser) {
  const role = currentUser?.role || '';
  const rawName = String(currentUser?.name || '').trim();

  if (role === 'Super Admin') {
    const cleanFull = rawName.replace(/^(dr\.?|admin|mr\.?|ms\.?|mrs\.?|prof\.?)\s+/i, '').trim();
    return cleanFull ? `Hello, ${cleanFull}! 👋` : 'Hello! 👋';
  }

  if (role === 'Department Admin') {
    const cleanFull = rawName.replace(/^dr\.?\s+/i, '').trim();
    return cleanFull ? `Hello Dr. ${cleanFull}! 👋` : 'Hello! 👋';
  }

  // Other roles (HOD, Faculty, Student): keep existing first-name greeting
  const firstName = rawName.split(/\s+/)[0];
  return firstName ? `Hello, ${firstName}! 👋` : 'Hello! 👋';
}

/**
 * Generates dynamic, role-aware, Markdown-formatted operational answers
 * directly from live AppContext datasets and recent conversation history.
 */
export function generateCampusAssistantReply(prompt, data) {
  const rawPrompt = String(prompt || '').trim();
  const q = rawPrompt.toLowerCase();
  const {
    assets = [],
    assignments = [],
    maintenanceRequests = [],
    notices = [],
    displayScreens = [],
    notifications = [],
    currentUser = null,
    history = [],
  } = data || {};

  if (!q) {
    throw new Error('Prompt cannot be empty.');
  }

  if (q.includes('__simulate_error__')) {
    throw new Error('Assistant service temporarily unavailable. Please retry.');
  }

  const role = currentUser?.role || 'Super Admin';
  const isAdmin = role === 'Super Admin' || role === 'Department Admin';
  const isStudent = role === 'Student';
  const firstName = (currentUser?.name || '').trim().split(/\s+/)[0];
  const userDept =
    typeof currentUser?.department === 'object'
      ? currentUser?.department?.code || currentUser?.department?.name || ''
      : currentUser?.dept || '';

  // Greeting / Conversational intro
  if (/^(hi|hello|hey|good morning|good afternoon|good evening|hii+)[\s!.]*$/i.test(q)) {
    const greetingLine = formatAssistantGreeting(currentUser);
    const capabilities = isStudent
      ? [
          '- **Available Assets** & your personal equipment assignments',
          '- **Published Notices** & upcoming **Placement Drives**',
          '- **Campus Overview** & unread notifications',
        ]
      : [
          '- **Asset Inventory** (available, assigned, and department breakdown)',
          '- **Maintenance Queue** & equipment under repair',
          '- **Overdue Returns** & active assignments',
          '- **Published Notices**, **Placements**, & **Display Screens**',
        ];
    return [
      `${greetingLine} I'm **Campus AI**. How can I help you today?`,
      '',
      'Here is what I can check for you in real time:',
      ...capabilities,
    ].join('\n');
  }

  // Help / Capabilities
  if (q === 'help' || q.includes('what can you do')) {
    return [
      '### Campus AI Capabilities',
      'I read live campus data to answer questions about:',
      '- **Assets:** Availability, department counts, and assets under maintenance',
      '- **Assignments:** Active allocations and overdue returns',
      '- **Maintenance:** Pending, approved, and in-progress service tickets',
      '- **Notices & Placements:** Active announcements, expiring notices, and placement drives',
      '- **Display Screens:** Online/offline digital signage status',
    ].join('\n');
  }

  const availableAssets = assets.filter((a) => a.status === 'Available');
  const assignedAssets = assets.filter((a) => a.status === 'Assigned');
  const maintAssets = assets.filter((a) => a.status === 'Under Maintenance');
  const retiredAssets = assets.filter((a) => a.status === 'Retired');

  const overdueAssignments = assignments.filter((a) => a.status === 'Overdue');
  const myAssignments = assignments.filter(
    (a) =>
      currentUser?.name &&
      String(a.assignedTo || '').toLowerCase() === String(currentUser.name).toLowerCase()
  );

  const pendingMaint = maintenanceRequests.filter(
    (r) => r.status === 'Pending' || r.status === 'Approved'
  );
  const inProgressMaint = maintenanceRequests.filter((r) => r.status === 'In Progress');
  const completedMaint = maintenanceRequests.filter((r) => r.status === 'Completed');

  const publishedNotices = notices.filter((n) => isNoticeDisplayable(n));
  const onlineScreens = displayScreens.filter((s) => s.status === 'Online');
  const offlineScreens = displayScreens.filter((s) => s.status === 'Offline');
  const maintScreens = displayScreens.filter((s) => s.status === 'Maintenance');

  // Resolve context for short follow-ups ("which ones?", "show details")
  let resolvedTopic = inferTopicFromText(q);
  if (!resolvedTopic && isFollowUpDetailQuery(q)) {
    for (let i = history.length - 1; i >= 0; i -= 1) {
      if (history[i]?.role === 'user') {
        resolvedTopic = inferTopicFromText(history[i].text);
        if (resolvedTopic) break;
      }
    }
  }

  // 1. Placement & Internship Opportunities
  if (resolvedTopic === 'placements') {
    const placementNotices = publishedNotices.filter((n) => {
      const text = `${n.category || ''} ${n.title || ''} ${n.description || ''}`.toLowerCase();
      return (
        n.category === 'Placement' ||
        text.includes('placement') ||
        text.includes('internship') ||
        text.includes('hiring') ||
        text.includes('recruitment') ||
        text.includes('tcs') ||
        text.includes('infosys')
      );
    });

    if (placementNotices.length === 0) {
      return 'There are currently **0 active placement or internship notices** published. Check back soon or ask about all published campus notices.';
    }

    const lines = placementNotices.map((n, idx) => {
      const deptLabel = n.dept || 'All Campus';
      return [
        `${idx + 1}. **${n.title}**`,
        `   - **Category:** ${n.category || 'Placement'}`,
        `   - **Audience:** ${n.audience || 'Students'} (${deptLabel})`,
        `   - **Expiry:** ${formatReadableDate(n.expiryDate)}`,
      ].join('\n');
    });

    return `Here ${placementNotices.length === 1 ? 'is the' : `are the ${placementNotices.length}`} active placement & opportunity notice${placementNotices.length === 1 ? '' : 's'}:\n\n${lines.join('\n\n')}`;
  }

  // 2. Overdue returns (role-aware)
  if (resolvedTopic === 'overdue_assignments') {
    if (isStudent) {
      const myOverdue = myAssignments.filter((a) => a.status === 'Overdue');
      if (myOverdue.length === 0) {
        return 'Good news: you currently have **0 overdue asset returns** on your account.';
      }
      const list = myOverdue.map(
        (a, i) =>
          `${i + 1}. **${a.assetName}**\n   - **Expected Return:** ${formatReadableDate(a.expectedReturn)}\n   - **Department:** ${a.dept || 'Campus'}`
      );
      return `You have **${myOverdue.length}** overdue return(s):\n\n${list.join('\n\n')}`;
    }

    if (overdueAssignments.length === 0) {
      return 'Good news: there are currently **0 overdue asset returns** across campus.';
    }
    const list = overdueAssignments.map((a, idx) => {
      const code = safeDisplayCode(a.assignmentCode, a.id);
      const assetCode = safeDisplayCode(a.assetCode, a.assetId);
      const label = assetCode ? `${a.assetName} (\`${assetCode}\`)` : a.assetName;
      return [
        `${idx + 1}. **${label}**${code ? ` · \`${code}\`` : ''}`,
        `   - **Assigned To:** ${a.assignedTo} (${a.dept || 'N/A'})`,
        `   - **Expected Return:** ${formatReadableDate(a.expectedReturn)}`,
      ].join('\n');
    });
    return `There are **${overdueAssignments.length}** overdue asset return(s) right now:\n\n${list.join('\n\n')}`;
  }

  // 3. Personal / All Assignments
  if (resolvedTopic === 'assignments') {
    const targetList = isStudent ? myAssignments : assignments;
    if (targetList.length === 0) {
      return isStudent
        ? 'You currently have **0 active asset assignments**.'
        : 'There are currently **0 asset assignments** recorded.';
    }
    const list = targetList.slice(0, 8).map((a, idx) => {
      const assetCode = safeDisplayCode(a.assetCode, a.assetId);
      return [
        `${idx + 1}. **${a.assetName}**${assetCode ? ` (\`${assetCode}\`)` : ''}`,
        `   - **Assigned To:** ${a.assignedTo || currentUser?.name || 'User'}`,
        `   - **Status:** ${a.status} · **Expected Return:** ${formatReadableDate(a.expectedReturn)}`,
      ].join('\n');
    });
    return `Here are ${isStudent ? 'your' : 'the'} current asset assignments (**${targetList.length}** total):\n\n${list.join('\n\n')}`;
  }

  // 4. Maintenance requests or assets under maintenance
  if (resolvedTopic === 'maintenance_requests' || resolvedTopic === 'maintenance_assets') {
    if (isStudent) {
      return 'Detailed maintenance tickets are restricted to **Faculty** and **Administrators**. You can ask me about **available assets**, **your assignments**, or **published notices**.';
    }

    if (resolvedTopic === 'maintenance_requests') {
      const activeTickets = maintenanceRequests.filter((r) =>
        ['Pending', 'Approved', 'In Progress'].includes(r.status)
      );
      const summaryLines = [
        `### Maintenance Queue Summary (${maintenanceRequests.length} total tickets)`,
        `- **Pending / Approved:** ${pendingMaint.length}`,
        `- **In Progress:** ${inProgressMaint.length}`,
        `- **Completed:** ${completedMaint.length}`,
      ];
      if (activeTickets.length > 0) {
        summaryLines.push('', '**Active Tickets:**');
        activeTickets.slice(0, 8).forEach((r, idx) => {
          const ticketCode = safeDisplayCode(r.ticketCode, r.id);
          const assetCode = safeDisplayCode(r.assetCode, r.assetId);
          summaryLines.push(
            `${idx + 1}. **${r.assetName}**${assetCode ? ` (\`${assetCode}\`)` : ''}${ticketCode ? ` · \`${ticketCode}\`` : ''}`
          );
          summaryLines.push(
            `   - **Status:** ${r.status} · **Priority:** ${r.priority} · **Technician:** ${r.technician || 'Unassigned'}`
          );
        });
      }
      return summaryLines.join('\n');
    }

    if (maintAssets.length === 0) {
      return 'There are currently **0 assets** marked **Under Maintenance**.';
    }
    const list = maintAssets.map((a, idx) => {
      const code = safeDisplayCode(a.assetCode, a.id);
      return [
        `${idx + 1}. **${a.name}**${code ? ` (\`${code}\`)` : ''}`,
        `   - **Department:** ${a.dept || 'N/A'} · **Location:** ${a.location || 'N/A'}`,
        `   - **Condition:** ${a.condition || 'N/A'}`,
      ].join('\n');
    });
    return `There ${maintAssets.length === 1 ? 'is **1** asset' : `are **${maintAssets.length}** assets`} currently **Under Maintenance**:\n\n${list.join('\n\n')}`;
  }

  // 5. Department distribution
  if (resolvedTopic === 'departments') {
    const counts = {};
    assets.forEach((a) => {
      const deptName = a.dept || 'Unassigned';
      counts[deptName] = (counts[deptName] || 0) + 1;
    });
    const ranked = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    if (ranked.length === 0) {
      return 'No assets are currently registered in inventory.';
    }
    const [topDept, topCount] = ranked[0];
    const tableRows = ranked
      .map(([dept, count]) => `| ${dept} | ${count} |`)
      .join('\n');
    return [
      `**${topDept}** currently has the highest asset count (**${topCount}** asset${topCount === 1 ? '' : 's'}).`,
      '',
      `### Department Breakdown (${assets.length} total)`,
      '| Department | Assets |',
      '| :--- | :--- |',
      tableRows,
    ].join('\n');
  }

  // 6. Notices (including expiring notices)
  if (resolvedTopic === 'notices') {
    if (q.includes('expir')) {
      const now = new Date();
      const soon = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
      const expiring = publishedNotices.filter((n) => {
        if (!n.expiryDate) return false;
        const exp = new Date(n.expiryDate);
        return exp >= now && exp <= soon;
      });
      if (expiring.length === 0) {
        return 'There are **0 published notices** expiring within the next 14 days.';
      }
      const list = expiring.map(
        (n, idx) =>
          `${idx + 1}. **${n.title}**\n   - **Category:** ${n.category}\n   - **Expiry:** ${formatReadableDate(n.expiryDate)}`
      );
      return `Here are the **${expiring.length}** notice(s) expiring within 14 days:\n\n${list.join('\n\n')}`;
    }

    if (publishedNotices.length === 0) {
      return 'There are currently **0 active published notices**.';
    }
    const list = publishedNotices.map((n, idx) => {
      const audience = n.audience || 'All';
      return [
        `${idx + 1}. **${n.title}**`,
        `   - **Category:** ${n.category || 'General'}`,
        `   - **Audience:** ${audience}${n.dept ? ` (${n.dept})` : ''}`,
        `   - **Expiry:** ${formatReadableDate(n.expiryDate)}`,
      ].join('\n');
    });
    return `Here ${publishedNotices.length === 1 ? 'is the **1** currently active published notice' : `are the **${publishedNotices.length}** currently active published notices`}:\n\n${list.join('\n\n')}`;
  }

  // 7. Display Screens
  if (resolvedTopic === 'screens') {
    if (isStudent) {
      return `Digital signage currently has **${onlineScreens.length} of ${displayScreens.length}** campus display screens **Online**, showing **${publishedNotices.length}** active notice(s).`;
    }
    const attention = [...offlineScreens, ...maintScreens].map((s, idx) => {
      const code = safeDisplayCode(s.screenCode, s.id);
      return `${idx + 1}. **${s.name}**${code ? ` (\`${code}\`)` : ''} — ${s.building || 'Campus'} (**${s.status}**)`;
    });
    return [
      `### Display Screens Status (${displayScreens.length} total)`,
      `- **Online:** ${onlineScreens.length}`,
      `- **Offline:** ${offlineScreens.length}`,
      `- **Maintenance:** ${maintScreens.length}`,
      attention.length > 0 ? `\n**Screens needing attention:**\n${attention.join('\n')}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  // 8. Available assets
  if (resolvedTopic === 'available_assets' || q.includes('total asset')) {
    const wantsList =
      q.includes('show') ||
      q.includes('list') ||
      q.includes('which') ||
      q.includes('detail') ||
      isFollowUpDetailQuery(q);

    if (availableAssets.length === 0) {
      return `There are currently **0 Available assets** out of **${assets.length}** tracked campus assets.`;
    }

    if (!wantsList && q.includes('how many')) {
      return `There are currently **${availableAssets.length} available assets** in the campus inventory (out of **${assets.length}** total tracked assets).`;
    }

    const list = availableAssets.slice(0, 12).map((a, idx) => {
      const code = safeDisplayCode(a.assetCode, a.id);
      return [
        `${idx + 1}. **${a.name}**${code ? ` (\`${code}\`)` : ''}`,
        `   - **Category:** ${a.category || 'General'} · **Department:** ${a.dept || 'Campus'}`,
        `   - **Location:** ${a.location || 'N/A'}`,
      ].join('\n');
    });
    const extra =
      availableAssets.length > 12
        ? `\n\n*Showing 12 of ${availableAssets.length} available assets.*`
        : '';
    return `**${availableAssets.length}** of **${assets.length}** tracked assets are currently **Available**:\n\n${list.join('\n\n')}${extra}`;
  }

  // 9. Notifications
  if (resolvedTopic === 'notifications') {
    const unread = notifications.filter((n) => !n.read);
    return `You have **${unread.length} unread notification(s)** out of **${notifications.length}** total alert(s).`;
  }

  // 10. Executive Summary (default)
  const utilization = assets.length ? Math.round((assignedAssets.length / assets.length) * 100) : 0;
  if (isStudent) {
    return [
      `### Smart Campus Summary${userDept ? ` (${userDept})` : ''}`,
      `- **Available Assets:** ${availableAssets.length} of ${assets.length}`,
      `- **Your Active Assignments:** ${myAssignments.length}`,
      `- **Published Notices:** ${publishedNotices.length}`,
      `- **Unread Alerts:** ${notifications.filter((n) => !n.read).length}`,
    ].join('\n');
  }

  const activeMaintTotal = pendingMaint.length + inProgressMaint.length;
  return [
    '### Smart Campus Live Summary',
    `- **Total Assets:** ${assets.length}`,
    `- **Available:** ${availableAssets.length}`,
    `- **Assigned:** ${assignedAssets.length} (${utilization}% utilization)`,
    `- **Under Maintenance:** ${maintAssets.length}`,
    `- **Retired:** ${retiredAssets.length}`,
    `- **Overdue Returns:** ${overdueAssignments.length}`,
    `- **Active Maintenance Requests:** ${activeMaintTotal}`,
    `- **Live Display Screens:** ${onlineScreens.length}/${displayScreens.length} (${publishedNotices.length} published notices)`,
    `- **Unread Alerts:** ${notifications.filter((n) => !n.read).length}`,
  ].join('\n');
}

/**
 * Generates context-aware & role-aware follow-up suggestion chips.
 */
export function getFollowUpSuggestions(lastUserPrompt = '', role = 'Super Admin') {
  const topic = inferTopicFromText(lastUserPrompt);
  const isStudent = role === 'Student';

  if (topic === 'available_assets') {
    return isStudent
      ? ['Show available assets.', 'Show recently published notices.', 'What placement opportunities are available?']
      : ['Show available assets.', 'Which department has the most assets?', 'Which assets are under maintenance?'];
  }
  if (topic === 'placements') {
    return [
      'Show recently published notices.',
      'Give me a campus summary.',
      'How many assets are available?',
    ];
  }
  if (topic === 'maintenance_requests' || topic === 'maintenance_assets') {
    return [
      'Which assets are under maintenance?',
      'Give me a campus summary.',
      'Show overdue asset returns.',
    ];
  }
  if (topic === 'notices' || topic === 'screens') {
    return isStudent
      ? ['What placement opportunities are available?', 'How many assets are available?', 'Give me a campus summary.']
      : ['What is the current status of display screens?', 'What placement opportunities are available?', 'Give me a campus summary.'];
  }

  const base = isStudent
    ? [
        'How many assets are available?',
        'Show recently published notices.',
        'What placement opportunities are available?',
      ]
    : SUGGESTED_PROMPTS;

  return base
    .filter((p) => p.toLowerCase() !== String(lastUserPrompt).trim().toLowerCase())
    .slice(0, 3);
}
