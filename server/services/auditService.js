import { AssetHistory } from '../models/AssetHistory.js';
import { Notification } from '../models/Notification.js';

export async function recordAssetHistory(
  {
    asset,
    department = null,
    actor,
    action,
    description = '',
    previousValue = '',
    newValue = '',
    relatedEntityType = null,
    relatedEntityId = null,
    metadata = {},
  },
  session = null
) {
  const doc = {
    asset,
    department,
    actor,
    action,
    description,
    previousValue,
    newValue,
    relatedEntityType,
    relatedEntityId,
    metadata,
    occurredAt: new Date(),
  };

  if (session) {
    const [created] = await AssetHistory.create([doc], { session });
    return created;
  }
  return AssetHistory.create(doc);
}

export async function dispatchNotification(
  {
    title,
    message,
    category = 'System Alerts',
    priority = 'Medium',
    recipientUser = null,
    recipientDepartment = null,
    relatedEntityType = null,
    relatedEntityId = null,
    relatedRoute = '',
  },
  session = null
) {
  if (!recipientUser && !recipientDepartment) return null;

  const doc = {
    title,
    message,
    category,
    priority,
    recipientUser,
    recipientDepartment,
    relatedEntityType,
    relatedEntityId,
    relatedRoute,
  };

  if (session) {
    const [created] = await Notification.create([doc], { session });
    return created;
  }
  return Notification.create(doc);
}
