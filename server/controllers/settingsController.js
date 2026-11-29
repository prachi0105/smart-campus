import { SystemSettings } from '../models/SystemSettings.js';
import { ROLES } from '../config/rbac.js';
import { sendSuccess } from '../utils/ApiResponse.js';

function sanitizeSettingsForRole(settings, role) {
  if (role === ROLES.SUPER_ADMIN) {
    return settings;
  }

  const publicFields = {
    _id: settings._id,
    key: settings.key,
    institutionName: settings.institutionName,
    timezone: settings.timezone,
    address: settings.address,
    contactEmail: settings.contactEmail,
    contactPhone: settings.contactPhone,
    assetPrefix: settings.assetPrefix,
    allowedAssetStatuses: settings.allowedAssetStatuses,
    allowedAssetCategories: settings.allowedAssetCategories,
    allowedMaintenanceCategories: settings.allowedMaintenanceCategories,
    appearance: settings.appearance,
    updatedAt: settings.updatedAt,
  };

  if (role === ROLES.DEPARTMENT_ADMIN) {
    return {
      ...publicFields,
      requireCoordinatorApproval: settings.requireCoordinatorApproval,
      notificationPreferences: settings.notificationPreferences,
    };
  }

  return publicFields;
}

export async function getSystemSettings(req, res, next) {
  try {
    let settings = await SystemSettings.findOne({ key: 'global' })
      .populate('updatedBy', 'name email role')
      .lean();

    if (!settings) {
      settings = (await SystemSettings.create({ key: 'global' })).toObject();
    }

    return sendSuccess(res, {
      message: 'System settings fetched successfully',
      data: sanitizeSettingsForRole(settings, req.user?.role),
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateSystemSettings(req, res, next) {
  try {
    let settings = await SystemSettings.findOne({ key: 'global' });
    if (!settings) {
      settings = new SystemSettings({ key: 'global' });
    }

    const {
      institutionName,
      timezone,
      address,
      contactEmail,
      contactPhone,
      requireCoordinatorApproval,
      assetPrefix,
      allowedAssetStatuses,
      allowedAssetCategories,
      allowedMaintenanceCategories,
      security,
      notificationPreferences,
      appearance,
    } = req.body;

    if (institutionName) settings.institutionName = String(institutionName).trim();
    if (timezone) settings.timezone = String(timezone).trim();
    if (address !== undefined) settings.address = String(address).trim();
    if (contactEmail) settings.contactEmail = String(contactEmail).trim().toLowerCase();
    if (contactPhone !== undefined) settings.contactPhone = String(contactPhone).trim();
    if (requireCoordinatorApproval !== undefined) settings.requireCoordinatorApproval = Boolean(requireCoordinatorApproval);
    if (assetPrefix) settings.assetPrefix = String(assetPrefix).trim().toUpperCase();

    if (Array.isArray(allowedAssetStatuses)) settings.allowedAssetStatuses = allowedAssetStatuses;
    if (Array.isArray(allowedAssetCategories)) settings.allowedAssetCategories = allowedAssetCategories;
    if (Array.isArray(allowedMaintenanceCategories)) settings.allowedMaintenanceCategories = allowedMaintenanceCategories;

    if (security && typeof security === 'object') {
      if (security.passwordPolicy) settings.security.passwordPolicy = security.passwordPolicy;
      if (security.sessionTimeoutMinutes) settings.security.sessionTimeoutMinutes = Number(security.sessionTimeoutMinutes);
      if (security.twoFactorEnabled !== undefined) settings.security.twoFactorEnabled = Boolean(security.twoFactorEnabled);
    }

    if (notificationPreferences && typeof notificationPreferences === 'object') {
      settings.notificationPreferences = {
        ...settings.notificationPreferences.toObject(),
        ...notificationPreferences,
      };
    }

    if (appearance && typeof appearance === 'object') {
      if (appearance.theme) settings.appearance.theme = appearance.theme;
      if (appearance.sidebarPref) settings.appearance.sidebarPref = appearance.sidebarPref;
      if (appearance.density) settings.appearance.density = appearance.density;
    }

    settings.updatedBy = req.user._id;

    await settings.save();

    const populated = await SystemSettings.findById(settings._id)
      .populate('updatedBy', 'name email role')
      .lean();

    return sendSuccess(res, {
      message: 'System settings updated successfully',
      data: populated,
    });
  } catch (err) {
    return next(err);
  }
}
