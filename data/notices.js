// Extra feature: temporary notices (maintenance, closure, unusual noise).
// A notice is active until its endsAt time; expired ones are kept but hidden to everyone but the author.
import {ObjectId} from 'mongodb';
import {notices, studySpots} from '../config/mongoCollections.js';
import {
  ValidationError,
  NotFoundError,
  ForbiddenError,
  checkId,
  checkString,
  checkEnum,
  clean,
  NOTICE_TYPES,
  capitalize
} from '../helpers.js';

const MAX_NOTICE_DAYS = 14;

const toOutput = (n, now = new Date()) => ({
  ...n,
  _id: n._id.toString(),
  spotId: n.spotId.toString(),
  userId: n.userId.toString(),
  typeLabel: capitalize(n.type),
  active: n.endsAt > now
});

// endsAt arrives from a <input type="datetime-local"> as a string.
const checkEndsAt = (endsAt) => {
  endsAt = checkString(endsAt, 'End time');
  const date = new Date(endsAt);
  if (Number.isNaN(date.getTime())) throw new ValidationError('End time must be a valid date and time');
  const now = new Date();
  if (date <= now) throw new ValidationError('End time must be in the future');
  if (date.getTime() - now.getTime() > MAX_NOTICE_DAYS * 24 * 60 * 60 * 1000) {
    throw new ValidationError(`A temporary notice cannot last more than ${MAX_NOTICE_DAYS} days`);
  }
  return date;
};

export const createNotice = async (spotId, userId, type, text, endsAt) => {
  spotId = checkId(spotId, 'Study space ID');
  userId = checkId(userId, 'User ID');
  type = checkEnum(type, NOTICE_TYPES, 'Notice type');
  text = clean(checkString(text, 'Notice text', {min: 1, max: 300}));
  endsAt = checkEndsAt(endsAt);

  const spotCollection = await studySpots();
  if (!(await spotCollection.findOne({_id: new ObjectId(spotId)}, {projection: {_id: 1}}))) {
    throw new NotFoundError('Study space not found');
  }

  const noticeCollection = await notices();
  await noticeCollection.createIndex({spotId: 1, endsAt: -1});
  const now = new Date();
  const insertInfo = await noticeCollection.insertOne({
    spotId: new ObjectId(spotId),
    userId: new ObjectId(userId),
    type,
    text,
    createdAt: now,
    endsAt
  });
  if (!insertInfo.acknowledged) throw new Error('Could not add the notice');
  return toOutput(await noticeCollection.findOne({_id: insertInfo.insertedId}), now);
};

export const getActiveNoticesBySpot = async (spotId) => {
  spotId = checkId(spotId, 'Study space ID');
  const noticeCollection = await notices();
  const now = new Date();
  const list = await noticeCollection
    .find({spotId: new ObjectId(spotId), endsAt: {$gt: now}})
    .sort({createdAt: -1})
    .toArray();
  return list.map((n) => toOutput(n, now));
};

export const getExpiredNoticesByAuthor = async (spotId, userId) => {
  spotId = checkId(spotId, 'Study space ID');
  userId = checkId(userId, 'User ID');

  const noticeCollection = await notices();
  const now = new Date();
  const list = await noticeCollection
    .find({spotId: new ObjectId(spotId), userId: new ObjectId(userId), endsAt: {$lte: now}})
    .sort({endsAt: -1})
    .toArray();
  return list.map((n) => toOutput(n,now));
};

// {spotIdString: count of active notices}
export const getActiveNoticeCounts = async (spotIds) => {
  const result = {};
  for (const id of spotIds) result[id.toString()] = 0;
  if (spotIds.length === 0) return result;
  const noticeCollection = await notices();
  const list = await noticeCollection
    .find({spotId: {$in: spotIds.map((id) => new ObjectId(id.toString()))}, endsAt: {$gt: new Date()}})
    .project({spotId: 1})
    .toArray();
  for (const n of list) result[n.spotId.toString()] += 1;
  return result;
};

export const deleteNotice = async (noticeId, userId, isAdmin = false) => {
  noticeId = checkId(noticeId, 'Notice ID');
  userId = checkId(userId, 'User ID');
  const noticeCollection = await notices();
  const existing = await noticeCollection.findOne({_id: new ObjectId(noticeId)});
  if (!existing) throw new NotFoundError('Notice not found');
  if (existing.userId.toString() !== userId && !isAdmin) {
    throw new ForbiddenError('You can only remove your own notices');
  }
  await noticeCollection.deleteOne({_id: existing._id});
  return {deleted: true, spotId: existing.spotId.toString()};
};

export const deleteNoticesForSpot = async (spotId) => {
  spotId = checkId(spotId, 'Study space ID');
  const noticeCollection = await notices();
  await noticeCollection.deleteMany({spotId: new ObjectId(spotId)});
};
