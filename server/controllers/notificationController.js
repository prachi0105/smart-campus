import {
  Notification,
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_PRIORITIES,
} from '../models/Notification.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import {
  assertObjectId,
  buildPaginationMeta,
  parsePagination,
} from '../utils/queryHelpers.js';
import {
  deliverDueScheduledNotifications,
  sendRoleBasedNotification,
} from '../services/notificationService.js';
import { uploadDocumentBuffer } from '../services/uploadService.js';

function buildActiveInboxFilter(user) {
  const now = new Date();
  return {
    $and: [
      {
        $or: [
          { recipientUser: user._id },
          ...(user.department
            ? [{ recipientDepartment: user.department, recipientUser: null }]
            : []),
        ],
      },
      { deliveryStatus: { $ne: 'Scheduled' } },
      {
        $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
      },
    ],
  };
}

export async function listNotifications(req, res, next) {
  try {
    await deliverDueScheduledNotifications(req.app?.get('io')).catch(() => {});
    const { page, limit, skip } = parsePagination(req.query);

    const baseFilter = buildActiveInboxFilter(req.user);
    const filter = { ...baseFilter };

    if (req.query.unreadOnly === 'true' || req.query.isRead === 'false') {
      filter.isRead = false;
    } else if (req.query.isRead === 'true') {
      filter.isRead = true;
    }

    if (req.query.category && NOTIFICATION_CATEGORIES.includes(req.query.category)) {
      filter.category = req.query.category;
    }
    if (req.query.priority && NOTIFICATION_PRIORITIES.includes(req.query.priority)) {
      filter.priority = req.query.priority;
    }

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({ ...baseFilter, isRead: false }),
    ]);

    return sendSuccess(res, {
      message: 'Notifications fetched successfully',
      data: {
        notifications,
        unreadCount,
      },
      meta: buildPaginationMeta({ page, limit, total }),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getUnreadCount(req, res, next) {
  try {
    await deliverDueScheduledNotifications(req.app?.get('io')).catch(() => {});
    const baseFilter = buildActiveInboxFilter(req.user);
    const unreadCount = await Notification.countDocuments({ ...baseFilter, isRead: false });
    return sendSuccess(res, {
      message: 'Unread count fetched',
      data: { unreadCount },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getNotificationById(req, res, next) {
  try {
    assertObjectId(req.params.id, 'notification ID');
    const notification = await Notification.findById(req.params.id).lean();
    if (!notification) throw new ApiError(404, 'Notification not found');

    const isRecipient =
      (notification.recipientUser && String(notification.recipientUser) === String(req.user._id)) ||
      (!notification.recipientUser &&
        notification.recipientDepartment &&
        String(notification.recipientDepartment) === String(req.user.department));
    const isSender = notification.senderId && String(notification.senderId) === String(req.user._id);

    if (!isRecipient && !isSender && req.user.role !== 'Super Admin') {
      throw new ApiError(403, 'Permission denied');
    }

    return sendSuccess(res, { message: 'Notification fetched', data: notification });
  } catch (err) {
    return next(err);
  }
}

export async function getNotificationRecipients(req, res, next) {
  try {
    assertObjectId(req.params.id, 'notification ID');
    const notification = await Notification.findById(req.params.id).lean();
    if (!notification) throw new ApiError(404, 'Notification not found');

    const isSender = notification.senderId && String(notification.senderId) === String(req.user._id);
    if (!isSender && req.user.role !== 'Super Admin') {
      throw new ApiError(403, 'Only the sender or Super Admin can inspect delivery stats');
    }

    const match = notification.batchId
      ? { batchId: notification.batchId }
      : { _id: notification._id };

    const records = await Notification.find(match)
      .select('isRead readAt deliveryStatus recipientRole')
      .lean();

    const totalIntended = records.length;
    const readCount = records.filter((r) => r.isRead).length;
    const deliveredCount = records.filter((r) => r.deliveryStatus !== 'Scheduled').length;
    const unreadCount = totalIntended - readCount;

    return sendSuccess(res, {
      message: 'Delivery statistics fetched',
      data: {
        batchId: notification.batchId,
        totalIntended,
        deliveredCount,
        readCount,
        unreadCount,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function createNotification(req, res, next) {
  try {
    const result = await sendRoleBasedNotification({
      sender: req.user,
      payload: req.body || {},
      io: req.app?.get('io'),
    });

    return sendSuccess(res, {
      statusCode: 201,
      message:
        result.deliveryStatus === 'Scheduled'
          ? `Notification scheduled for ${result.recipientCount} recipient(s)`
          : `Notification delivered to ${result.recipientCount} recipient(s)`,
      data: result.notifications[0],
      meta: {
        batchId: result.batchId,
        deliveryStatus: result.deliveryStatus,
        recipientCount: result.recipientCount,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function uploadNotificationAttachment(req, res, next) {
  try {
    if (!req.file) throw new ApiError(400, 'Please select an attachment file');
    const url = await uploadDocumentBuffer(req.file, 'notifications');
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Attachment uploaded',
      data: { attachmentUrl: url, fileName: req.file.originalname },
    });
  } catch (err) {
    return next(err);
  }
}

export async function markNotificationRead(req, res, next) {
  try {
    assertObjectId(req.params.id, 'notification ID');
    const notification = await Notification.findById(req.params.id);
    if (!notification) {
      throw new ApiError(404, 'Notification not found');
    }

    const isOwnUser =
      notification.recipientUser && String(notification.recipientUser) === String(req.user._id);
    const isOwnDept =
      !notification.recipientUser &&
      notification.recipientDepartment &&
      String(notification.recipientDepartment) === String(req.user.department);

    if (!isOwnUser && !isOwnDept && req.user.role !== 'Super Admin') {
      throw new ApiError(403, 'Permission denied');
    }

    notification.isRead = true;
    notification.readAt = new Date();
    notification.deliveryStatus = 'Read';
    await notification.save();

    const baseFilter = buildActiveInboxFilter(req.user);
    const unreadCount = await Notification.countDocuments({ ...baseFilter, isRead: false });

    const io = req.app?.get('io');
    if (io) {
      io.to(`user:${req.user._id}`).emit('notification:read', {
        id: notification._id,
        unreadCount,
      });
    }

    return sendSuccess(res, {
      message: 'Notification marked as read',
      data: notification,
      meta: { unreadCount },
    });
  } catch (err) {
    return next(err);
  }
}

export async function markAllNotificationsRead(req, res, next) {
  try {
    const targetFilter = {
      ...buildActiveInboxFilter(req.user),
      isRead: false,
    };

    const updateRes = await Notification.updateMany(targetFilter, {
      $set: { isRead: true, readAt: new Date(), deliveryStatus: 'Read' },
    });

    const io = req.app?.get('io');
    if (io) {
      io.to(`user:${req.user._id}`).emit('notification:read-all', { unreadCount: 0 });
    }

    return sendSuccess(res, {
      message: 'All notifications marked as read',
      data: { modifiedCount: updateRes.modifiedCount, unreadCount: 0 },
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteNotification(req, res, next) {
  try {
    assertObjectId(req.params.id, 'notification ID');
    const notification = await Notification.findById(req.params.id);
    if (!notification) {
      throw new ApiError(404, 'Notification not found');
    }

    const isOwnUser =
      notification.recipientUser && String(notification.recipientUser) === String(req.user._id);
    if (!isOwnUser && req.user.role !== 'Super Admin') {
      throw new ApiError(403, 'Only the direct recipient or Super Admin can delete a notification');
    }

    await Notification.findByIdAndDelete(notification._id);

    const baseFilter = buildActiveInboxFilter(req.user);
    const unreadCount = await Notification.countDocuments({ ...baseFilter, isRead: false });

    const io = req.app?.get('io');
    if (io) {
      io.to(`user:${req.user._id}`).emit('notification:count-update', { unreadCount });
    }

    return sendSuccess(res, {
      message: 'Notification deleted successfully',
      data: { id: notification._id, unreadCount },
    });
  } catch (err) {
    return next(err);
  }
}

export async function clearAllNotifications(req, res, next) {
  try {
    const deleteFilter =
      req.user.role === 'Super Admin' || req.user.role === 'Department Admin'
        ? {
            $or: [
              { recipientUser: req.user._id },
              ...(req.user.department
                ? [{ recipientDepartment: req.user.department, recipientUser: null }]
                : []),
            ],
          }
        : { recipientUser: req.user._id };

    const result = await Notification.deleteMany(deleteFilter);

    return sendSuccess(res, {
      message: 'Cleared all permitted notifications',
      data: { deletedCount: result.deletedCount },
    });
  } catch (err) {
    return next(err);
  }
}
