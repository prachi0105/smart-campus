import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { io as createSocketClient } from 'socket.io-client';
import api from '../services/api';
import assetService from '../services/assetService';
import assignmentService from '../services/assignmentService';
import maintenanceService from '../services/maintenanceService';
import historyService from '../services/historyService';
import noticeService from '../services/noticeService';
import displayScreenService from '../services/displayScreenService';
import notificationService from '../services/notificationService';
import departmentService from '../services/departmentService';
import userService from '../services/userService';
import settingsService from '../services/settingsService';
import studentService from '../services/studentService';

import {
  adaptAsset,
  adaptAssignment,
  adaptMaintenanceTicket,
  adaptNotice,
  adaptDisplayScreen,
  adaptNotification,
  adaptDepartment,
  adaptUser,
  adaptHistoryEvent,
} from '../utils/entityAdapters';

import { ACTIVE_MAINTENANCE_STATUSES } from '../utils/maintenanceHelpers';
import { isNoticeDisplayable } from '../utils/noticeHelpers';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [globalSearch, setGlobalSearch] = useState('');

  // Domain state collections populated from backend
  const [assets, setAssets] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [maintenanceRequests, setMaintenanceRequests] = useState([]);
  const [preventiveSchedules, setPreventiveSchedules] = useState([]);
  const [historyEvents, setHistoryEvents] = useState([]);
  const [notices, setNotices] = useState([]);
  const [displayScreens, setDisplayScreens] = useState([]);
  const [playlists, setPlaylists] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [serverUnreadCount, setServerUnreadCount] = useState(0);
  const [departments, setDepartments] = useState([]);
  const [users, setUsers] = useState([]);
  const [headerAlerts, setHeaderAlerts] = useState([]);
  const [myStudentProfile, setMyStudentProfile] = useState(null);

  const [notificationPreferences, setNotificationPreferences] = useState({
    email: true,
    inApp: true,
    push: false,
    criticalMaintenance: true,
    overdueAssignments: true,
    screenOffline: true,
    dailyDigest: false,
  });

  const [currentUser, setCurrentUser] = useState(null);
  const [rbac, setRbac] = useState({ scope: 'self', permissions: [] });
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState(null);

  const [systemSettings, setSystemSettings] = useState({
    institutionName: 'Smart Campus Institute of Technology',
    timezone: 'IST',
    address: 'Sector 14, Knowledge Park, Bengaluru, Karnataka 560064',
    contactEmail: 'admin@smartcampus.edu',
    contactPhone: '+91 80 2845 9100',
    requireCoordinatorApproval: true,
    assetPrefix: 'AST-',
    assetStatuses: 'Available, Assigned, Under Maintenance, Retired',
    assetCategories: 'Laptops, Desktops, Projectors, Printers, Networking, Furniture',
    maintCategories: 'Preventive, Corrective, Emergency, Calibration',
    passwordPolicy: 'strong',
    sessionTimeout: '30',
    twoFactorEnabled: true,
    theme: 'light',
    sidebarPref: 'expanded',
    density: 'comfortable',
  });

  const applyAuthenticatedSession = useCallback((userData, rbacData) => {
    if (!userData) {
      setCurrentUser(null);
      setRbac({ scope: 'self', permissions: [] });
      setAssets([]);
      setAssignments([]);
      setMaintenanceRequests([]);
      setNotices([]);
      setDisplayScreens([]);
      setNotifications([]);
      setDepartments([]);
      setUsers([]);
      setHistoryEvents([]);
      setMyStudentProfile(null);
      return;
    }
    setCurrentUser({
      ...userData,
      subtitle: userData.subtitle || userData.role,
    });
    if (rbacData) {
      setRbac(rbacData);
    }
  }, []);

  const refreshMyStudentProfile = useCallback(async () => {
    const res = await studentService.getMe();
    if (res?.data) {
      setMyStudentProfile(res.data);
    }
    return res?.data || null;
  }, []);

  useEffect(() => {
    if (currentUser?.role === 'Student') {
      refreshMyStudentProfile().catch(() => {});
    } else {
      setMyStudentProfile(null);
    }
  }, [currentUser?._id, currentUser?.role, refreshMyStudentProfile]);

  // Real-time Socket.IO connection for authenticated notifications
  useEffect(() => {
    if (!currentUser?._id) return undefined;

    const token = localStorage.getItem('scams_access_token');
    const socket = createSocketClient('/', {
      withCredentials: true,
      auth: token ? { token } : undefined,
      transports: ['websocket', 'polling'],
    });

    socket.on('notification:new', (raw) => {
      if (!raw) return;
      const adapted = adaptNotification(raw);
      setNotifications((prev) => {
        if (prev.some((n) => String(n._id || n.id) === String(adapted.id))) return prev;
        return [adapted, ...prev];
      });
      setHeaderAlerts((prev) => [
        {
          id: adapted.id,
          title: adapted.title,
          description: adapted.desc || adapted.message,
          time: adapted.time,
          unread: true,
          path: adapted.actionUrl || adapted.relatedRoute || '/notifications',
        },
        ...prev.filter((a) => String(a.id) !== String(adapted.id)).slice(0, 4),
      ]);
      setServerUnreadCount((c) => c + 1);
    });

    socket.on('notification:read', ({ id, unreadCount }) => {
      if (id) {
        setNotifications((prev) =>
          prev.map((n) =>
            String(n._id || n.id) === String(id) ? { ...n, read: true, isRead: true } : n
          )
        );
        setHeaderAlerts((prev) =>
          prev.map((a) => (String(a.id) === String(id) ? { ...a, unread: false } : a))
        );
      }
      if (typeof unreadCount === 'number') setServerUnreadCount(unreadCount);
    });

    socket.on('notification:read-all', ({ unreadCount }) => {
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true, isRead: true })));
      setHeaderAlerts((prev) => prev.map((a) => ({ ...a, unread: false })));
      setServerUnreadCount(typeof unreadCount === 'number' ? unreadCount : 0);
    });

    socket.on('notification:count-update', ({ unreadCount }) => {
      if (typeof unreadCount === 'number') setServerUnreadCount(unreadCount);
    });

    return () => {
      socket.disconnect();
    };
  }, [currentUser?._id]);

  // Fetch all live collections from backend
  const loadAllData = useCallback(async () => {
    setDataLoading(true);
    setDataError(null);

    try {
      const results = await Promise.allSettled([
        assetService.getAll({ limit: 100 }),
        assignmentService.getAll({ limit: 100 }),
        maintenanceService.getAll({ limit: 100 }),
        noticeService.getAll({ limit: 100 }),
        displayScreenService.getAll({ limit: 100 }),
        notificationService.getAll({ limit: 100 }),
        departmentService.getAll({ limit: 100 }),
        userService.getAll({ limit: 100 }),
        historyService.getAll({ limit: 100 }),
        settingsService.get(),
        maintenanceService.getPreventiveSchedules(),
      ]);

      const [
        assetsRes,
        assignmentsRes,
        maintRes,
        noticesRes,
        screensRes,
        notifsRes,
        deptRes,
        usersRes,
        historyRes,
        settingsRes,
        preventiveRes,
      ] = results;

      if (assetsRes.status === 'fulfilled') {
        const raw = assetsRes.value?.data || [];
        setAssets(raw.map(adaptAsset));
      }
      if (assignmentsRes.status === 'fulfilled') {
        const raw = assignmentsRes.value?.data || [];
        setAssignments(raw.map(adaptAssignment));
      }
      if (maintRes.status === 'fulfilled') {
        const raw = maintRes.value?.data || [];
        setMaintenanceRequests(raw.map(adaptMaintenanceTicket));
      }
      if (noticesRes.status === 'fulfilled') {
        const raw = noticesRes.value?.data || [];
        setNotices(raw.map(adaptNotice));
      }
      if (screensRes.status === 'fulfilled') {
        const raw = screensRes.value?.data || [];
        setDisplayScreens(raw.map(adaptDisplayScreen));
      }
      if (notifsRes.status === 'fulfilled') {
        const raw = notifsRes.value?.data?.notifications || [];
        const adaptedNotifs = raw.map(adaptNotification);
        setNotifications(adaptedNotifs);
        if (typeof notifsRes.value?.data?.unreadCount === 'number') {
          setServerUnreadCount(notifsRes.value.data.unreadCount);
        }

        // Derive header alerts from top notifications
        setHeaderAlerts(
          adaptedNotifs.slice(0, 5).map((n) => ({
            id: n.id,
            title: n.title,
            description: n.desc || n.message,
            time: n.time,
            unread: !n.read,
            path: n.relatedRoute || '/notifications',
          }))
        );
      }
      if (deptRes.status === 'fulfilled') {
        const raw = deptRes.value?.data || [];
        setDepartments(raw.map(adaptDepartment));
      }
      if (usersRes.status === 'fulfilled') {
        const raw = usersRes.value?.data || [];
        setUsers(raw.map(adaptUser));
      }
      if (historyRes.status === 'fulfilled') {
        const raw = historyRes.value?.data || [];
        setHistoryEvents(raw.map(adaptHistoryEvent));
      }
      if (settingsRes.status === 'fulfilled') {
        const s = settingsRes.value?.data;
        if (s) {
          setSystemSettings((prev) => ({
            ...prev,
            ...s,
            institutionName: s.institutionName || prev.institutionName,
            timezone: s.timezone || prev.timezone,
            contactEmail: s.contactEmail || prev.contactEmail,
            contactPhone: s.contactPhone || prev.contactPhone,
            assetPrefix: s.assetPrefix || prev.assetPrefix,
          }));
        }
      }
      if (preventiveRes?.status === 'fulfilled') {
        const raw = preventiveRes.value?.data || [];
        if (raw.length > 0) {
          setPreventiveSchedules(
            raw.map((s) => ({
              ...s,
              id: s._id || s.scheduleCode,
              dept: s.department?.code || s.deptCode || 'All Campus',
            }))
          );
        }
      }
    } catch (err) {
      console.error('Failed to load application data:', err);
      setDataError(err.message || 'Error loading live campus data');
    } finally {
      setDataLoading(false);
    }
  }, []);

  const hydrateSession = useCallback(async () => {
    setAuthLoading(true);
    try {
      const res = await api.get('/auth/me');
      const { user, rbac: userRbac } = res.data?.data || {};
      applyAuthenticatedSession(user, userRbac);
      if (user) {
        await loadAllData();
      }
    } catch {
      localStorage.removeItem('scams_token');
      applyAuthenticatedSession(null, null);
    } finally {
      setAuthLoading(false);
    }
  }, [applyAuthenticatedSession, loadAllData]);

  useEffect(() => {
    hydrateSession();
  }, [hydrateSession]);

  useEffect(() => {
    const handleAuthExpired = () => {
      applyAuthenticatedSession(null, null);
    };
    window.addEventListener('scams:auth-expired', handleAuthExpired);
    return () => window.removeEventListener('scams:auth-expired', handleAuthExpired);
  }, [applyAuthenticatedSession]);

  const loginUser = useCallback(
    async ({ email, password }) => {
      const res = await api.post('/auth/login', { email, password });
      const { user, accessToken } = res.data?.data || {};
      if (accessToken) {
        localStorage.setItem('scams_token', accessToken);
      }
      try {
        const meRes = await api.get('/auth/me');
        const { user: freshUser, rbac: userRbac } = meRes.data?.data || {};
        applyAuthenticatedSession(freshUser || user, userRbac);
        await loadAllData();
        return freshUser || user;
      } catch {
        applyAuthenticatedSession(user, null);
        return user;
      }
    },
    [applyAuthenticatedSession, loadAllData]
  );

  const registerUser = useCallback(
    async ({ name, email, password, phone }) => {
      const res = await api.post('/auth/register', { name, email, password, phone });
      const { user, accessToken } = res.data?.data || {};
      if (accessToken) {
        localStorage.setItem('scams_token', accessToken);
      }
      try {
        const meRes = await api.get('/auth/me');
        const { user: freshUser, rbac: userRbac } = meRes.data?.data || {};
        applyAuthenticatedSession(freshUser || user, userRbac);
        await loadAllData();
        return freshUser || user;
      } catch {
        applyAuthenticatedSession(user, null);
        return user;
      }
    },
    [applyAuthenticatedSession, loadAllData]
  );

  const logoutUser = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Clear local session even if server cookie/token already expired
    } finally {
      localStorage.removeItem('scams_token');
      applyAuthenticatedSession(null, null);
    }
  }, [applyAuthenticatedSession]);

  const hasPermission = useCallback(
    (permission) => {
      if (!currentUser) return false;
      const perms = rbac?.permissions || [];
      return perms.includes('*') || perms.includes(permission);
    },
    [currentUser, rbac]
  );

  const maintenanceCount = useMemo(
    () =>
      maintenanceRequests.filter((r) => ACTIVE_MAINTENANCE_STATUSES.includes(r.status)).length,
    [maintenanceRequests]
  );

  const unreadNotifications = useMemo(
    () => Math.max(serverUnreadCount, notifications.filter((item) => !item.read).length),
    [serverUnreadCount, notifications]
  );

  // --------------------------------------------------------------------------
  // ASSET MUTATIONS
  // --------------------------------------------------------------------------
  const createAsset = useCallback(
    async (payload) => {
      // Find department ID if string code supplied
      let deptId = payload.department;
      if (!deptId || typeof deptId !== 'string' || deptId.length !== 24) {
        const matchDept = departments.find((d) => d.code === payload.dept || d._id === payload.department);
        if (matchDept) deptId = matchDept._id;
      }

      let backendCategory = payload.category || 'Desktops';
      if (backendCategory === 'Computing') backendCategory = 'Desktops';
      else if (
        !['Laptops', 'Printers', 'Projectors', 'Desktops', 'Networking', 'Furniture', 'Lab Instruments', 'Display Screens', 'Other'].includes(
          backendCategory
        )
      ) {
        backendCategory = 'Other';
      }

      const suppliedCode = payload.assetCode || payload.id;
      const validCode =
        suppliedCode && typeof suppliedCode === 'string' && suppliedCode.startsWith('AST-') && suppliedCode.length < 20
          ? suppliedCode
          : `AST-${Date.now().toString().slice(-6)}`;

      const body = {
        assetCode: validCode,
        name: payload.name,
        category: backendCategory,
        brand: payload.brand || '',
        model: payload.model || '',
        serialNumber: payload.serial || payload.serialNumber || undefined,
        department: deptId,
        location: {
          building: payload.building || payload.location?.split(' ')[0] || 'Main Block',
          floor: payload.floor || '',
          room: payload.room || payload.location || 'General Store',
        },
        status: payload.status || 'Available',
        condition: payload.condition || 'Good',
        purchaseCost: Number(String(payload.cost || payload.purchaseCost || 0).replace(/[^\d.]/g, '')) || 0,
        purchaseDate:
          payload.purchaseDate && payload.purchaseDate !== '—' ? payload.purchaseDate : undefined,
        warrantyExpiry:
          (payload.warranty && payload.warranty !== '—' ? payload.warranty : undefined) ||
          (payload.warrantyExpiry && payload.warrantyExpiry !== '—' ? payload.warrantyExpiry : undefined),
        description: payload.description || '',
      };

      const res = await assetService.create(body);
      const adapted = adaptAsset(res.data);
      setAssets((prev) => [adapted, ...prev]);

      // Refresh history events
      historyService.getAll({ limit: 100 }).then((hRes) => {
        if (hRes?.data) setHistoryEvents(hRes.data.map(adaptHistoryEvent));
      });

      return adapted;
    },
    [departments]
  );

  const updateAsset = useCallback(async (id, payload) => {
    const targetId = payload._id || id;
    const body = { ...payload };
    if (typeof body.location === 'string') {
      const parts = body.location.split(' ');
      body.location = {
        building: parts[0] || 'Main Block',
        room: parts.slice(1).join(' ') || parts[0] || 'Room',
      };
    }
    const res = await assetService.update(targetId, body);
    const adapted = adaptAsset(res.data);
    setAssets((prev) => prev.map((a) => (a._id === targetId || a.id === id ? adapted : a)));
    return adapted;
  }, []);

  const deleteAsset = useCallback(async (id) => {
    await assetService.delete(id);
    setAssets((prev) => prev.filter((a) => a._id !== id && a.id !== id));
  }, []);

  // --------------------------------------------------------------------------
  // ASSIGNMENT MUTATIONS
  // --------------------------------------------------------------------------
  const createAssignment = useCallback(
    async (payload) => {
      // Resolve asset ObjectId
      const targetAsset = assets.find((a) => a.id === payload.assetId || a._id === payload.assetId || a.assetCode === payload.assetId);
      const assetObjectId = targetAsset?._id || payload.assetId;

      // Resolve user ObjectId
      const targetUser = users.find((u) => u.id === payload.userId || u._id === payload.userId || u.name === payload.assignedTo);
      const userObjectId = targetUser?._id || payload.assignedToUser || payload.userId;

      const body = {
        assignmentCode: payload.assignmentCode || payload.id,
        asset: assetObjectId,
        assignedToUser: payload.assignType === 'Department' ? undefined : userObjectId,
        assignType: payload.assignType || 'Faculty',
        issueDate: payload.assignedDate || payload.issueDate || new Date().toISOString(),
        expectedReturnDate: payload.expectedReturn || payload.expectedReturnDate || undefined,
        purpose: payload.purpose || '',
        notes: payload.notes || '',
      };

      const res = await assignmentService.create(body);
      const adapted = adaptAssignment(res.data);
      setAssignments((prev) => [adapted, ...prev]);

      // Update local asset status to 'Assigned'
      setAssets((prev) =>
        prev.map((a) =>
          a._id === assetObjectId || a.id === payload.assetId
            ? { ...a, status: 'Assigned' }
            : a
        )
      );

      // Refresh history events
      historyService.getAll({ limit: 100 }).then((hRes) => {
        if (hRes?.data) setHistoryEvents(hRes.data.map(adaptHistoryEvent));
      });

      return adapted;
    },
    [assets, users]
  );

  const returnAsset = useCallback(async (id, payload = {}) => {
    const res = await assignmentService.returnAsset(id, payload);
    const adapted = adaptAssignment(res.data);
    setAssignments((prev) => prev.map((asn) => (asn._id === id || asn.id === id ? adapted : asn)));

    // Re-fetch assets to respect backend's state preservation
    assetService.getAll({ limit: 100 }).then((aRes) => {
      if (aRes?.data) setAssets(aRes.data.map(adaptAsset));
    });

    historyService.getAll({ limit: 100 }).then((hRes) => {
      if (hRes?.data) setHistoryEvents(hRes.data.map(adaptHistoryEvent));
    });

    return adapted;
  }, []);

  const updateAssignment = useCallback(async (id, payload) => {
    const res = await assignmentService.update(id, payload);
    const adapted = adaptAssignment(res.data);
    setAssignments((prev) => prev.map((asn) => (asn._id === id || asn.id === id ? adapted : asn)));
    return adapted;
  }, []);

  // --------------------------------------------------------------------------
  // MAINTENANCE MUTATIONS
  // --------------------------------------------------------------------------
  const createMaintenanceRequest = useCallback(
    async (payload) => {
      const targetAsset = assets.find(
        (a) => a.id === payload.assetId || a._id === payload.assetId || a.assetCode === payload.assetId
      );
      const assetObjectId = targetAsset?._id || payload.assetId;

      const body = {
        ticketCode: payload.ticketCode || payload.id,
        asset: assetObjectId,
        issue: payload.issue,
        type: payload.type || 'Corrective',
        priority: payload.priority || 'Medium',
        scheduledDate: payload.scheduledDate || undefined,
        estimatedCost: Number(String(payload.estimatedCost || 0).replace(/[^\d.]/g, '')) || 0,
        notes: payload.notes || '',
      };

      const res = await maintenanceService.create(body);
      const adapted = adaptMaintenanceTicket(res.data);
      setMaintenanceRequests((prev) => [adapted, ...prev]);

      // Update asset status to 'Under Maintenance'
      setAssets((prev) =>
        prev.map((a) =>
          a._id === assetObjectId || a.id === payload.assetId
            ? { ...a, status: 'Under Maintenance' }
            : a
        )
      );

      // Refresh history & notifications
      historyService.getAll({ limit: 100 }).then((hRes) => {
        if (hRes?.data) setHistoryEvents(hRes.data.map(adaptHistoryEvent));
      });
      notificationService.getAll({ limit: 100 }).then((nRes) => {
        if (nRes?.data?.notifications) setNotifications(nRes.data.notifications.map(adaptNotification));
      });

      return { ok: true, request: adapted };
    },
    [assets]
  );

  const updateMaintenanceRequest = useCallback(async (id, updates) => {
    // If updating to completed, call complete endpoint for state preservation
    if (updates.status === 'Completed') {
      const res = await maintenanceService.complete(id, updates);
      const adapted = adaptMaintenanceTicket(res.data);
      setMaintenanceRequests((prev) => prev.map((r) => (r._id === id || r.id === id ? adapted : r)));
      assetService.getAll({ limit: 100 }).then((aRes) => {
        if (aRes?.data) setAssets(aRes.data.map(adaptAsset));
      });
      return { ok: true, request: adapted };
    }

    const res = await maintenanceService.update(id, updates);
    const adapted = adaptMaintenanceTicket(res.data);
    setMaintenanceRequests((prev) => prev.map((r) => (r._id === id || r.id === id ? adapted : r)));
    return { ok: true, request: adapted };
  }, []);

  const completeMaintenanceRequest = useCallback(async (id, payload = {}) => {
    const res = await maintenanceService.complete(id, payload);
    const adapted = adaptMaintenanceTicket(res.data);
    setMaintenanceRequests((prev) => prev.map((r) => (r._id === id || r.id === id ? adapted : r)));

    // Re-fetch assets so state preservation (Assigned vs Available) is accurate from MongoDB
    assetService.getAll({ limit: 100 }).then((aRes) => {
      if (aRes?.data) setAssets(aRes.data.map(adaptAsset));
    });

    historyService.getAll({ limit: 100 }).then((hRes) => {
      if (hRes?.data) setHistoryEvents(hRes.data.map(adaptHistoryEvent));
    });

    return adapted;
  }, []);

  const logPreventiveCheck = useCallback(async (scheduleId) => {
    const res = await maintenanceService.logPreventiveCheck(scheduleId);
    const updated = res?.data;
    if (updated) {
      const adapted = {
        ...updated,
        id: updated._id || updated.scheduleCode,
        dept: updated.department?.code || updated.deptCode || 'All Campus',
      };
      setPreventiveSchedules((prev) =>
        prev.map((item) => (item._id === updated._id || item.id === scheduleId || item.scheduleCode === scheduleId ? adapted : item))
      );
      return adapted;
    }
    return null;
  }, []);

  // --------------------------------------------------------------------------
  // NOTICE MUTATIONS
  // --------------------------------------------------------------------------
  const createNotice = useCallback(
    async (payload) => {
      let deptId = payload.department;
      if (payload.dept && payload.dept !== 'All Campus') {
        const matchDept = departments.find((d) => d.code === payload.dept || d._id === payload.dept);
        if (matchDept) deptId = matchDept._id;
      }

      let backendPriority = payload.priority || 'Normal';
      if (backendPriority === 'High') backendPriority = 'Urgent';
      else if (backendPriority === 'Medium') backendPriority = 'Important';
      else if (backendPriority === 'Low') backendPriority = 'Normal';
      else if (!['Normal', 'Important', 'Urgent'].includes(backendPriority)) backendPriority = 'Normal';

      const body = {
        noticeCode: payload.noticeCode || payload.id,
        title: payload.title,
        description: payload.desc || payload.description || '',
        category: payload.category || 'General',
        priority: backendPriority,
        status: payload.status || 'Published',
        audience: payload.audience || 'All',
        department: deptId || null,
        publishDate: payload.publishDate || new Date().toISOString(),
        expiryDate: payload.expiryDate || new Date(Date.now() + 30 * 86400000).toISOString(),
        pinned: Boolean(payload.pinned),
        attachmentName: payload.attachmentName || '',
        targetScope: payload.targetScope || { recipientGroup: 'all' },
        targetUsers: payload.targetUsers || [],
      };

      const res = await noticeService.create(body);
      const adapted = adaptNotice(res.data);
      setNotices((prev) => [adapted, ...prev]);
      return adapted;
    },
    [departments]
  );

  const updateNotice = useCallback(async (id, updates) => {
    const res = await noticeService.update(id, updates);
    const adapted = adaptNotice(res.data);
    setNotices((prev) => prev.map((n) => (n._id === id || n.id === id ? adapted : n)));
    return adapted;
  }, []);

  const toggleNoticePublish = useCallback(
    async (id) => {
      const existing = notices.find((n) => n._id === id || n.id === id);
      if (!existing) return;
      const nextStatus = existing.status === 'Published' ? 'Draft' : 'Published';
      return updateNotice(existing._id || id, { status: nextStatus });
    },
    [notices, updateNotice]
  );

  const deleteNotice = useCallback(async (id) => {
    await noticeService.delete(id);
    setNotices((prev) => prev.filter((n) => n._id !== id && n.id !== id));

    // Backend automatically purges from playlists, refresh screens
    displayScreenService.getAll({ limit: 100 }).then((sRes) => {
      if (sRes?.data) setDisplayScreens(sRes.data.map(adaptDisplayScreen));
    });
  }, []);

  // --------------------------------------------------------------------------
  // DISPLAY SCREEN MUTATIONS
  // --------------------------------------------------------------------------
  const createDisplayScreen = useCallback(
    async (payload) => {
      let deptId = payload.department;
      if (payload.dept && payload.dept !== 'All Campus') {
        const matchDept = departments.find((d) => d.code === payload.dept || d._id === payload.dept);
        if (matchDept) deptId = matchDept._id;
      }

      const body = {
        screenCode: payload.screenCode || payload.id,
        name: payload.name,
        building: payload.building,
        floor: payload.floor || '',
        location: payload.location,
        department: deptId || null,
        type: payload.type || 'Smart TV',
        orientation: payload.orientation || 'Landscape',
        resolution: payload.resolution || '1920x1080 (FHD)',
        status: payload.status || 'Online',
        schedule: payload.schedule || '08:00 AM – 08:00 PM',
        description: payload.description || '',
      };

      const res = await displayScreenService.create(body);
      const adapted = adaptDisplayScreen(res.data);
      setDisplayScreens((prev) => [adapted, ...prev]);
      return adapted;
    },
    [departments]
  );

  const updateDisplayScreen = useCallback(async (id, payload) => {
    const res = await displayScreenService.update(id, payload);
    const adapted = adaptDisplayScreen(res.data);
    setDisplayScreens((prev) => prev.map((s) => (s._id === id || s.id === id ? adapted : s)));
    return adapted;
  }, []);

  const deleteDisplayScreen = useCallback(async (id) => {
    await displayScreenService.delete(id);
    setDisplayScreens((prev) => prev.filter((s) => s._id !== id && s.id !== id));
  }, []);

  const assignNoticeToScreen = useCallback(
    async (screenId, { noticeId, durationSeconds = 15 }) => {
      const targetScreen = displayScreens.find((s) => s._id === screenId || s.id === screenId);
      if (!targetScreen) return { ok: false, error: 'Screen not found' };

      const existingNotices = targetScreen.assignedNotices || [];
      const noticeObjectId = notices.find((n) => n._id === noticeId || n.id === noticeId)?._id || noticeId;

      const nextPlaylist = [
        ...existingNotices.map((n, idx) => ({
          noticeId: n.noticeId?._id || n.noticeId,
          durationSeconds: n.durationSeconds || 15,
          order: idx + 1,
        })),
        {
          noticeId: noticeObjectId,
          durationSeconds: Number(durationSeconds) || 15,
          order: existingNotices.length + 1,
        },
      ];

      const res = await displayScreenService.updatePlaylist(targetScreen._id || screenId, nextPlaylist);
      const adapted = adaptDisplayScreen(res.data);
      setDisplayScreens((prev) => prev.map((s) => (s._id === screenId || s.id === screenId ? adapted : s)));
      return { ok: true, screen: adapted };
    },
    [displayScreens, notices]
  );

  const removeNoticeFromScreen = useCallback(
    async (screenId, noticeId) => {
      const targetScreen = displayScreens.find((s) => s._id === screenId || s.id === screenId);
      if (!targetScreen) return;

      const nextPlaylist = (targetScreen.assignedNotices || [])
        .filter((n) => n.noticeId !== noticeId && n.noticeId?._id !== noticeId)
        .map((n, idx) => ({
          noticeId: n.noticeId?._id || n.noticeId,
          durationSeconds: n.durationSeconds || 15,
          order: idx + 1,
        }));

      const res = await displayScreenService.updatePlaylist(targetScreen._id || screenId, nextPlaylist);
      const adapted = adaptDisplayScreen(res.data);
      setDisplayScreens((prev) => prev.map((s) => (s._id === screenId || s.id === screenId ? adapted : s)));
    },
    [displayScreens]
  );

  const reorderScreenNotice = useCallback(
    async (screenId, noticeId, direction) => {
      const targetScreen = displayScreens.find((s) => s._id === screenId || s.id === screenId);
      if (!targetScreen) return;

      const list = [...(targetScreen.assignedNotices || [])];
      const idx = list.findIndex((n) => n.noticeId === noticeId || n.noticeId?._id === noticeId);
      if (idx === -1) return;

      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= list.length) return;

      [list[idx], list[targetIdx]] = [list[targetIdx], list[idx]];
      const nextPlaylist = list.map((n, i) => ({
        noticeId: n.noticeId?._id || n.noticeId,
        durationSeconds: n.durationSeconds || 15,
        order: i + 1,
      }));

      const res = await displayScreenService.updatePlaylist(targetScreen._id || screenId, nextPlaylist);
      const adapted = adaptDisplayScreen(res.data);
      setDisplayScreens((prev) => prev.map((s) => (s._id === screenId || s.id === screenId ? adapted : s)));
    },
    [displayScreens]
  );

  const updateScreenNoticeDuration = useCallback(
    async (screenId, noticeId, duration) => {
      const targetScreen = displayScreens.find((s) => s._id === screenId || s.id === screenId);
      if (!targetScreen) return;

      const nextPlaylist = (targetScreen.assignedNotices || []).map((n, idx) => ({
        noticeId: n.noticeId?._id || n.noticeId,
        durationSeconds: (n.noticeId === noticeId || n.noticeId?._id === noticeId) ? Number(duration) : n.durationSeconds,
        order: idx + 1,
      }));

      const res = await displayScreenService.updatePlaylist(targetScreen._id || screenId, nextPlaylist);
      const adapted = adaptDisplayScreen(res.data);
      setDisplayScreens((prev) => prev.map((s) => (s._id === screenId || s.id === screenId ? adapted : s)));
    },
    [displayScreens]
  );

  // --------------------------------------------------------------------------
  // NOTIFICATION MUTATIONS
  // --------------------------------------------------------------------------
  const createNotification = useCallback(
    async (payload) => {
      const res = await notificationService.create(payload);
      const raw = res?.data;
      if (!raw) return res;
      const adapted = adaptNotification(raw);

      const matchesUser =
        raw.recipientUser && currentUser && String(raw.recipientUser) === String(currentUser._id || currentUser.id);
      const userDeptId = currentUser?.department?._id || currentUser?.department;
      const matchesDept =
        !raw.recipientUser && raw.recipientDepartment && userDeptId && String(raw.recipientDepartment) === String(userDeptId);

      if (res?.meta?.deliveryStatus !== 'Scheduled' && (matchesUser || matchesDept)) {
        setNotifications((prev) => {
          if (prev.some((n) => String(n._id || n.id) === String(adapted.id))) return prev;
          return [adapted, ...prev];
        });
      }

      return res;
    },
    [currentUser]
  );

  const toggleNotificationRead = useCallback(async (id) => {
    const res = await notificationService.markRead(id);
    setNotifications((prev) =>
      prev.map((n) => (n._id === id || n.id === id ? { ...n, read: true, isRead: true } : n))
    );
    setHeaderAlerts((prev) =>
      prev.map((a) => (String(a.id) === String(id) ? { ...a, unread: false } : a))
    );
    if (typeof res?.meta?.unreadCount === 'number') {
      setServerUnreadCount(res.meta.unreadCount);
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    await notificationService.markAllRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true, isRead: true })));
    setHeaderAlerts((prev) => prev.map((a) => ({ ...a, unread: false })));
    setServerUnreadCount(0);
  }, []);

  const deleteNotification = useCallback(async (id) => {
    const res = await notificationService.delete(id);
    setNotifications((prev) => prev.filter((n) => n._id !== id && n.id !== id));
    setHeaderAlerts((prev) => prev.filter((a) => String(a.id) !== String(id)));
    if (typeof res?.data?.unreadCount === 'number') {
      setServerUnreadCount(res.data.unreadCount);
    }
  }, []);

  const markAlertRead = useCallback((id) => {
    notificationService.markRead(id).catch(() => {});
    setHeaderAlerts((prev) =>
      prev.map((item) => (item.id === id ? { ...item, unread: false } : item))
    );
  }, []);

  const markAllAlertsRead = useCallback(() => {
    notificationService.markAllRead().catch(() => {});
    setHeaderAlerts((prev) => prev.map((item) => ({ ...item, unread: false })));
  }, []);

  // --------------------------------------------------------------------------
  // DEPARTMENT & USER MUTATIONS
  // --------------------------------------------------------------------------
  const resolveHodId = useCallback(
    (hodVal) => {
      if (!hodVal) return undefined;
      if (typeof hodVal === 'string' && /^[a-f\d]{24}$/i.test(hodVal)) return hodVal;
      const match = users.find((u) => u._id === hodVal || u.id === hodVal || u.name === hodVal);
      return match?._id || undefined;
    },
    [users]
  );

  const resolveDeptId = useCallback(
    (deptVal) => {
      if (!deptVal) return undefined;
      if (typeof deptVal === 'string' && /^[a-f\d]{24}$/i.test(deptVal)) return deptVal;
      const match = departments.find((d) => d._id === deptVal || d.id === deptVal || d.code === deptVal || d.name === deptVal);
      return match?._id || undefined;
    },
    [departments]
  );

  const createDepartment = useCallback(
    async (payload) => {
      const body = { ...payload, hod: resolveHodId(payload.hod) };
      const res = await departmentService.create(body);
      const adapted = adaptDepartment(res.data);
      setDepartments((prev) => [adapted, ...prev]);
      return adapted;
    },
    [resolveHodId]
  );

  const updateDepartment = useCallback(
    async (id, payload) => {
      const body = { ...payload };
      if ('hod' in body) {
        body.hod = resolveHodId(body.hod) ?? null;
      }
      const res = await departmentService.update(id, body);
      const adapted = adaptDepartment(res.data);
      setDepartments((prev) => prev.map((d) => (d._id === id || d.id === id ? adapted : d)));
      return adapted;
    },
    [resolveHodId]
  );

  const deleteDepartment = useCallback(async (id) => {
    await departmentService.delete(id);
    setDepartments((prev) => prev.filter((d) => d._id !== id && d.id !== id));
  }, []);

  const createUser = useCallback(
    async (payload) => {
      const body = {
        ...payload,
        department: resolveDeptId(payload.department || payload.dept),
      };
      const res = await userService.create(body);
      const adapted = adaptUser(res.data);
      setUsers((prev) => [adapted, ...prev]);
      return adapted;
    },
    [resolveDeptId]
  );

  const updateUser = useCallback(
    async (id, payload) => {
      const body = { ...payload };
      if (body.department !== undefined || body.dept !== undefined) {
        body.department = resolveDeptId(body.department || body.dept) ?? null;
      }
      const res = await userService.update(id, body);
      const adapted = adaptUser(res.data);
      setUsers((prev) => prev.map((u) => (u._id === id || u.id === id ? adapted : u)));
      return adapted;
    },
    [resolveDeptId]
  );

  const deleteUser = useCallback(async (id) => {
    await userService.delete(id);
    setUsers((prev) => prev.filter((u) => u._id !== id && u.id !== id));
  }, []);

  const updateSettings = useCallback(async (payload) => {
    const res = await settingsService.update(payload);
    setSystemSettings((prev) => ({ ...prev, ...res.data }));
    return res.data;
  }, []);

  const updateProfile = useCallback(async (payload) => {
    const res = await api.patch('/auth/me', payload);
    const updatedUser = res.data?.data?.user;
    if (updatedUser) {
      applyAuthenticatedSession(updatedUser);
    }
    return updatedUser;
  }, [applyAuthenticatedSession]);

  const uploadAvatar = useCallback(async (file) => {
    const formData = new FormData();
    formData.append('avatar', file);
    const res = await api.post('/auth/me/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    const updatedUser = res.data?.data?.user;
    if (updatedUser) {
      applyAuthenticatedSession(updatedUser);
    }
    return updatedUser;
  }, [applyAuthenticatedSession]);

  const changePassword = useCallback(async (payload) => {
    const res = await api.post('/auth/change-password', payload);
    return res.data;
  }, []);

  const recordQrScan = useCallback(async (assetIdOrCode, source = 'Manual QR scan') => {
    const res = await assetService.recordQrScan(assetIdOrCode, source);
    const adapted = adaptAsset(res.data);
    setAssets((prev) =>
      prev.map((a) => (a._id === adapted._id || a.assetCode === adapted.assetCode ? adapted : a))
    );
    historyService.getAll({ limit: 100 }).then((hRes) => {
      if (hRes?.data) setHistoryEvents(hRes.data.map(adaptHistoryEvent));
    });
    return adapted;
  }, []);

  const regenerateQr = useCallback(async (assetId) => {
    const res = await assetService.regenerateQr(assetId);
    const adapted = adaptAsset(res.data);
    setAssets((prev) =>
      prev.map((a) => (a._id === adapted._id || a.assetCode === adapted.assetCode ? adapted : a))
    );
    historyService.getAll({ limit: 100 }).then((hRes) => {
      if (hRes?.data) setHistoryEvents(hRes.data.map(adaptHistoryEvent));
    });
    return adapted;
  }, []);

  const logAssetEvent = useCallback((event) => {
    const newEvent = {
      id: `EVT-${Date.now()}`,
      timestamp: new Date().toISOString(),
      ...event,
    };
    setHistoryEvents((prev) => [newEvent, ...prev]);
  }, []);

  const clearAllNotifications = useCallback(async () => {
    await notificationService.clearAll();
    setNotifications([]);
    setHeaderAlerts([]);
  }, []);

  const value = useMemo(
    () => ({
      globalSearch,
      setGlobalSearch,
      assets,
      setAssets,
      createAsset,
      updateAsset,
      deleteAsset,
      assignments,
      setAssignments,
      createAssignment,
      returnAsset,
      updateAssignment,
      maintenanceRequests,
      setMaintenanceRequests,
      createMaintenanceRequest,
      updateMaintenanceRequest,
      completeMaintenanceRequest,
      logPreventiveCheck,
      preventiveSchedules,
      historyEvents,
      notices,
      setNotices,
      createNotice,
      updateNotice,
      toggleNoticePublish,
      deleteNotice,
      displayScreens,
      setDisplayScreens,
      createDisplayScreen,
      updateDisplayScreen,
      deleteDisplayScreen,
      assignNoticeToScreen,
      removeNoticeFromScreen,
      updateScreenNoticeDuration,
      reorderScreenNotice,
      playlists,
      setPlaylists,
      notifications,
      notificationPreferences,
      setNotificationPreferences,
      createNotification,
      toggleNotificationRead,
      markAllNotificationsRead,
      deleteNotification,
      maintenanceCount,
      unreadNotifications,
      headerAlerts,
      markAlertRead,
      markAllAlertsRead,
      departments,
      setDepartments,
      createDepartment,
      updateDepartment,
      deleteDepartment,
      users,
      setUsers,
      createUser,
      updateUser,
      deleteUser,
      currentUser,
      setCurrentUser,
      myStudentProfile,
      setMyStudentProfile,
      refreshMyStudentProfile,
      isAuthenticated: Boolean(currentUser),
      authLoading,
      dataLoading,
      dataError,
      loadAllData,
      refreshData: loadAllData,
      rbac,
      loginUser,
      registerUser,
      logoutUser,
      hydrateSession,
      hasPermission,
      systemSettings,
      setSystemSettings,
      updateSettings,
      updateSystemSettings: updateSettings,
      updateProfile,
      uploadAvatar,
      changePassword,
      recordQrScan,
      regenerateQr,
      logAssetEvent,
      clearAllNotifications,
    }),
    [
      globalSearch,
      assets,
      createAsset,
      updateAsset,
      deleteAsset,
      assignments,
      createAssignment,
      returnAsset,
      updateAssignment,
      maintenanceRequests,
      createMaintenanceRequest,
      updateMaintenanceRequest,
      completeMaintenanceRequest,
      logPreventiveCheck,
      preventiveSchedules,
      historyEvents,
      notices,
      createNotice,
      updateNotice,
      toggleNoticePublish,
      deleteNotice,
      displayScreens,
      createDisplayScreen,
      updateDisplayScreen,
      deleteDisplayScreen,
      assignNoticeToScreen,
      removeNoticeFromScreen,
      updateScreenNoticeDuration,
      reorderScreenNotice,
      playlists,
      notifications,
      notificationPreferences,
      createNotification,
      toggleNotificationRead,
      markAllNotificationsRead,
      deleteNotification,
      maintenanceCount,
      unreadNotifications,
      headerAlerts,
      markAlertRead,
      markAllAlertsRead,
      departments,
      createDepartment,
      updateDepartment,
      deleteDepartment,
      users,
      createUser,
      updateUser,
      deleteUser,
      currentUser,
      authLoading,
      dataLoading,
      dataError,
      loadAllData,
      rbac,
      loginUser,
      registerUser,
      logoutUser,
      hydrateSession,
      hasPermission,
      systemSettings,
      updateSettings,
      updateProfile,
      uploadAvatar,
      uploadAvatar,
      changePassword,
      recordQrScan,
      regenerateQr,
      logAssetEvent,
      clearAllNotifications,
      myStudentProfile,
      refreshMyStudentProfile,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppState() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppState must be used within an AppProvider');
  }
  return ctx;
}
