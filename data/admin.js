// Admin-only data: dashboard counts, newest submissions, and notice management.
// Kept separate from notices.js / reports.js so admin features stay in one place.
import {ObjectId} from 'mongodb';
import {users, studySpots, reviews, comments, crowdCheckIns, notices, reports} from '../config/mongoCollections.js';
import {capitalize} from '../helpers.js';
import {getUserMap} from './users.js';

const DAY_MS = 24 * 60 * 60 * 1000;

// Totals shown as stat tiles on /admin.
export const getDashboardCounts = async () => {
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * DAY_MS);
  const [userCol, spotCol, reviewCol, commentCol, checkInCol, noticeCol, reportCol] = await Promise.all([
    users(),
    studySpots(),
    reviews(),
    comments(),
    crowdCheckIns(),
    notices(),
    reports()
  ]);
  const [userCount, spotCount, newSpots, reviewCount, commentCount, checkIns24h, activeNotices, openReports] =
    await Promise.all([
      userCol.countDocuments({}),
      spotCol.countDocuments({}),
      spotCol.countDocuments({createdAt: {$gte: weekAgo}}),
      reviewCol.countDocuments({}),
      commentCol.countDocuments({isDeleted: {$ne: true}}),
      checkInCol.countDocuments({createdAt: {$gte: new Date(now.getTime() - DAY_MS)}}),
      noticeCol.countDocuments({endsAt: {$gt: now}}),
      reportCol.countDocuments({status: 'open'})
    ]);
  return {userCount, spotCount, newSpots, reviewCount, commentCount, checkIns24h, activeNotices, openReports};
};

// Newest study spaces with the submitter's name.
export const getNewestSpots = async (limit = 5) => {
  const spotCol = await studySpots();
  const list = await spotCol.find({}).sort({createdAt: -1}).limit(limit).toArray();
  const people = await getUserMap(list.map((s) => s.createdBy));
  return list.map((s) => ({
    _id: s._id.toString(),
    name: s.name,
    building: s.building,
    createdAt: s.createdAt,
    submitter: people[s.createdBy.toString()] || {displayName: 'Unknown'}
  }));
};

// Newest reviews with author and space name.
export const getNewestReviews = async (limit = 5) => {
  const reviewCol = await reviews();
  const list = await reviewCol.find({}).sort({createdAt: -1}).limit(limit).toArray();
  const people = await getUserMap(list.map((r) => r.userId));
  const spotNames = await spotNameMap(list.map((r) => r.spotId));
  return list.map((r) => ({
    _id: r._id.toString(),
    spotId: r.spotId.toString(),
    spotName: spotNames[r.spotId.toString()] || 'Deleted space',
    overall: r.ratings.overall,
    text: r.text.length > 120 ? `${r.text.slice(0, 117)}...` : r.text,
    createdAt: r.createdAt,
    author: people[r.userId.toString()] || {displayName: 'Unknown'}
  }));
};

// {spotIdString: name}
const spotNameMap = async (ids) => {
  const unique = [...new Set(ids.map((id) => id.toString()))];
  if (unique.length === 0) return {};
  const spotCol = await studySpots();
  const found = await spotCol
    .find({_id: {$in: unique.map((id) => new ObjectId(id))}})
    .project({name: 1})
    .toArray();
  const map = {};
  for (const s of found) map[s._id.toString()] = s.name;
  return map;
};

// Every notice on the site for the admin notice page.
// filter: 'active' (default) | 'expired' | 'all'. Active ones end soonest first; expired newest first.
export const getAllNotices = async (filter = 'active') => {
  if (!['active', 'expired', 'all'].includes(filter)) filter = 'active';
  const now = new Date();
  const query = filter === 'active' ? {endsAt: {$gt: now}} : filter === 'expired' ? {endsAt: {$lte: now}} : {};
  const noticeCol = await notices();
  const list = await noticeCol.find(query).toArray();
  const people = await getUserMap(list.map((n) => n.userId));
  const spotNames = await spotNameMap(list.map((n) => n.spotId));
  const out = list.map((n) => ({
    _id: n._id.toString(),
    spotId: n.spotId.toString(),
    spotName: spotNames[n.spotId.toString()] || 'Deleted space',
    type: n.type,
    typeLabel: capitalize(n.type),
    text: n.text,
    createdAt: n.createdAt,
    endsAt: n.endsAt,
    active: n.endsAt > now,
    author: people[n.userId.toString()] || {displayName: 'Unknown'}
  }));
  out.sort((a, b) => {
    if (a.active !== b.active) return a.active ? -1 : 1;
    return a.active ? a.endsAt - b.endsAt : b.endsAt - a.endsAt;
  });
  return out;
};

// Deletes several expired notices at once (cleanup button). Active notices are never touched.
export const deleteExpiredNotices = async () => {
  const noticeCol = await notices();
  const info = await noticeCol.deleteMany({endsAt: {$lte: new Date()}});
  return {deletedCount: info.deletedCount};
};

// Used by the nav badge.
export const countOpenReports = async () => {
  const reportCol = await reports();
  return reportCol.countDocuments({status: 'open'});
};
