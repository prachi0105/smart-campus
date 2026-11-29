import { ApiError } from '../utils/ApiError.js';
import { isValidObjectId } from '../utils/queryHelpers.js';

export function requireFields(body, fields) {
  const missing = [];
  for (const field of fields) {
    const val = body?.[field];
    if (val === undefined || val === null || (typeof val === 'string' && !val.trim())) {
      missing.push({ field, message: `${field} is required` });
    }
  }
  if (missing.length > 0) {
    throw new ApiError(400, 'Validation failed', missing);
  }
}

export function validateAssetPayload(body = {}, { isUpdate = false } = {}) {
  const errors = [];
  if (!isUpdate) {
    if (!body.assetCode || !String(body.assetCode).trim()) {
      errors.push({ field: 'assetCode', message: 'assetCode is required' });
    }
    if (!body.name || !String(body.name).trim()) {
      errors.push({ field: 'name', message: 'name is required' });
    }
    if (!body.category || !String(body.category).trim()) {
      errors.push({ field: 'category', message: 'category is required' });
    }
    if (!body.location?.building || !body.location?.room) {
      errors.push({ field: 'location', message: 'location.building and location.room are required' });
    }
  }
  if (body.purchaseCost !== undefined && Number(body.purchaseCost) < 0) {
    errors.push({ field: 'purchaseCost', message: 'purchaseCost cannot be negative' });
  }
  if (errors.length > 0) {
    throw new ApiError(400, 'Validation failed', errors);
  }
}

export function validateAssignmentPayload(body = {}) {
  const errors = [];
  if (!isValidObjectId(body.asset)) {
    errors.push({ field: 'asset', message: 'Valid asset ID is required' });
  }
  const assignType = body.assignType || 'Faculty';
  if (assignType !== 'Department' && !isValidObjectId(body.assignedToUser)) {
    errors.push({ field: 'assignedToUser', message: 'Valid assignedToUser ID is required' });
  }
  const issueDate = body.issueDate ? new Date(body.issueDate) : new Date();
  if (Number.isNaN(issueDate.getTime())) {
    errors.push({ field: 'issueDate', message: 'Invalid issueDate' });
  }
  if (body.expectedReturnDate) {
    const expected = new Date(body.expectedReturnDate);
    if (Number.isNaN(expected.getTime()) || expected < issueDate) {
      errors.push({
        field: 'expectedReturnDate',
        message: 'expectedReturnDate must be a valid date on or after issueDate',
      });
    }
  }
  if (errors.length > 0) {
    throw new ApiError(400, 'Validation failed', errors);
  }
}

export function validateNoticeDates(publishDateRaw, expiryDateRaw) {
  const publishDate = new Date(publishDateRaw);
  const expiryDate = new Date(expiryDateRaw);
  if (Number.isNaN(publishDate.getTime()) || Number.isNaN(expiryDate.getTime())) {
    throw new ApiError(400, 'Valid publishDate and expiryDate are required');
  }
  if (expiryDate < publishDate) {
    throw new ApiError(400, 'expiryDate cannot be earlier than publishDate');
  }
  return { publishDate, expiryDate };
}

export function validatePlaylistItems(playlist) {
  if (!Array.isArray(playlist)) {
    throw new ApiError(400, 'playlist must be an array');
  }
  const seen = new Set();
  for (let i = 0; i < playlist.length; i += 1) {
    const item = playlist[i];
    if (!isValidObjectId(item?.noticeId)) {
      throw new ApiError(400, `playlist[${i}].noticeId must be a valid Notice ID`);
    }
    const key = String(item.noticeId);
    if (seen.has(key)) {
      throw new ApiError(400, 'Duplicate noticeId entries are not allowed in a screen playlist');
    }
    seen.add(key);

    const duration = item.durationSeconds !== undefined ? Number(item.durationSeconds) : 15;
    if (!Number.isFinite(duration) || duration < 3 || duration > 300) {
      throw new ApiError(400, `playlist[${i}].durationSeconds must be between 3 and 300`);
    }
    const order = item.order !== undefined ? Number(item.order) : i + 1;
    if (!Number.isFinite(order) || order < 1) {
      throw new ApiError(400, `playlist[${i}].order must be at least 1`);
    }
  }
}
