// Study spaces: directory, search/filter/sort, details, submit/edit/delete.
import {ObjectId} from 'mongodb';
import {studySpots} from '../config/mongoCollections.js';
import * as reviewData from './reviews.js';
import * as checkInData from './checkins.js';
import * as commentData from './comments.js';
import * as noticeData from './notices.js';
import * as reportData from './reports.js';
import * as userData from './users.js';
import {
  ValidationError,
  NotFoundError,
  ForbiddenError,
  checkId,
  checkString,
  checkEnum,
  checkStudyTypes,
  checkNullableBoolean,
  clean,
  normalizeKey,
  STUDY_TYPES,
  NOISE_LEVELS,
  OUTLET_OPTIONS,
  SORT_OPTIONS,
  capitalize
} from '../helpers.js';

const toOutput = (s) => ({
  ...s,
  _id: s._id.toString(),
  createdBy: s.createdBy.toString(),
  noiseLevelLabel: capitalize(s.noiseLevel),
  studyTypeLabels: s.studyTypes.map(capitalize).join(' & '),
  outletLabel: capitalize(s.amenities.outletAvailability)
});

// Validates every user-supplied field of a listing and returns the cleaned object.
const validateSpotFields = (fields) => {
  const name = clean(checkString(fields.name, 'Name', {min: 2, max: 100}));
  const building = clean(checkString(fields.building, 'Building', {min: 2, max: 100}));
  const roomOrArea = clean(checkString(fields.roomOrArea, 'Room or area', {min: 1, max: 100}));
  const description = clean(checkString(fields.description, 'Description', {min: 10, max: 1000}));
  const studyTypes = checkStudyTypes(fields.studyTypes);
  const noiseLevel = checkEnum(fields.noiseLevel, NOISE_LEVELS, 'Noise level');
  const amenities = {
    outletAvailability: checkEnum(fields.outletAvailability || 'unknown', OUTLET_OPTIONS, 'Outlet availability'),
    wifi: checkNullableBoolean(fields.wifi, 'Wi-Fi'),
    wheelchairAccessible: checkNullableBoolean(fields.wheelchairAccessible, 'Wheelchair accessible'),
    whiteboard: checkNullableBoolean(fields.whiteboard, 'Whiteboard')
  };
  return {name, building, roomOrArea, description, studyTypes, noiseLevel, amenities};
};

// Instructor feedback #4: compare normalized building + room (case/whitespace-insensitive).
// Returns the matching listing or null. excludeId lets an edit skip itself.
export const findDuplicate = async (building, roomOrArea, excludeId = null) => {
  building = checkString(building, 'Building');
  roomOrArea = checkString(roomOrArea, 'Room or area');
  const key = normalizeKey(building, roomOrArea);
  const spotCollection = await studySpots();
  const query = {duplicateKey: key};
  if (excludeId) query._id = {$ne: new ObjectId(checkId(excludeId, 'Study space ID'))};
  const match = await spotCollection.findOne(query);
  return match ? toOutput(match) : null;
};

// confirmNotDuplicate: the user saw the warning and checked "this is not a duplicate".
export const createSpot = async (userId, fields, confirmNotDuplicate = false) => {
  userId = checkId(userId, 'User ID');
  const cleaned = validateSpotFields(fields);

  const duplicate = await findDuplicate(cleaned.building, cleaned.roomOrArea);
  if (duplicate && !confirmNotDuplicate) {
    const err = new ValidationError(
      `A listing already exists for ${duplicate.building} - ${duplicate.roomOrArea} ("${duplicate.name}"). Confirm that your space is different before submitting.`
    );
    err.duplicate = duplicate;
    throw err;
  }

  const spotCollection = await studySpots();
  await spotCollection.createIndex({createdBy: 1});
  await spotCollection.createIndex({duplicateKey: 1});
  await spotCollection.createIndex({name: 1});

  const now = new Date();
  const insertInfo = await spotCollection.insertOne({
    ...cleaned,
    duplicateKey: normalizeKey(cleaned.building, cleaned.roomOrArea),
    createdBy: new ObjectId(userId),
    createdAt: now,
    updatedAt: now
  });
  if (!insertInfo.acknowledged) throw new Error('Could not create the study space');
  return toOutput(await spotCollection.findOne({_id: insertInfo.insertedId}));
};

export const getSpotById = async (spotId) => {
  spotId = checkId(spotId, 'Study space ID');
  const spotCollection = await studySpots();
  const spot = await spotCollection.findOne({_id: new ObjectId(spotId)});
  if (!spot) throw new NotFoundError('Study space not found');
  return toOutput(spot);
};

// Adds ratings, current crowd status, active notice count and last activity to each spot.
const enrich = async (spots) => {
  const ids = spots.map((s) => s._id);
  const [ratings, statuses, noticeCounts] = await Promise.all([
    reviewData.getRatingSummaries(ids),
    checkInData.getCurrentStatuses(ids),
    noticeData.getActiveNoticeCounts(ids)
  ]);
  for (const s of spots) {
    s.ratings = ratings[s._id];
    s.crowdStatus = statuses[s._id];
    s.activeNoticeCount = noticeCounts[s._id];
  }
  return spots;
};

// Latest of: listing updatedAt, newest review, newest active comment, newest check-in.
const lastActivity = async (spot) => {
  const [lastReview, lastComment, lastCheckIn] = await Promise.all([
    reviewData.getRatingSummary(spot._id).then((r) => r.lastReviewAt),
    commentData.getLatestActiveCommentTime(spot._id),
    checkInData.getLatestCheckInTime(spot._id)
  ]);
  let latest = spot.updatedAt;
  for (const d of [lastReview, lastComment, lastCheckIn]) {
    if (d && d > latest) latest = d;
  }
  return latest;
};

// Every building that has at least one space, for the directory dropdown
export const getBuildings = async () => {
  const spotCollection = await studySpots();
  const names = await spotCollection.distinct('building');

  return names.sort((a, b) => a.localeCompare(b));
};

// options: {q, studyType, noiseLevel, outlets, wifi, accessible, whiteboard, sort}
export const searchSpots = async (options = {}) => {
  const query = {};

  if (options.q && typeof options.q === 'string' && options.q.trim().length) {
    const q = options.q.trim();
    if (q.length > 100) throw new ValidationError('Search text is too long');
    // Escape regex special characters so user input can't break the query
    const safe = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.$or = [{name: {$regex: safe, $options: 'i'}}, {building: {$regex: safe, $options: 'i'}}];
  }

  if (options.building) {
    if (typeof options.building !== 'string' || options.building.length > 100){
      throw new ValidationError('Invalid building');
    }
    
    query.building = options.building;
  }

  if (options.studyType) query.studyTypes = checkEnum(options.studyType, STUDY_TYPES, 'Study type');
  if (options.noiseLevel) query.noiseLevel = checkEnum(options.noiseLevel, NOISE_LEVELS, 'Noise level');
  if (options.outlets) {
    query['amenities.outletAvailability'] = checkEnum(options.outlets, OUTLET_OPTIONS, 'Outlet availability');
  }
  // Accessibility filter includes only spaces confirmed accessible (unknown is not enough)
  if (options.accessible === 'true' || options.accessible === true) query['amenities.wheelchairAccessible'] = true;
  if (options.wifi === 'true' || options.wifi === true) query['amenities.wifi'] = true;
  if (options.whiteboard === 'true' || options.whiteboard === true) query['amenities.whiteboard'] = true;

  const sort = options.sort ? checkEnum(options.sort, SORT_OPTIONS, 'Sort') : 'name';

  const spotCollection = await studySpots();
  const list = (await spotCollection.find(query).toArray()).map(toOutput);
  await enrich(list);

  if (sort === 'name') {
    list.sort((a, b) => a.name.localeCompare(b.name));
  } else if (sort === 'rating') {
    // Rated spaces first (highest overall first); unrated at the end, by name
    list.sort((a, b) => {
      const ra = a.ratings.overall;
      const rb = b.ratings.overall;
      if (ra === null && rb === null) return a.name.localeCompare(b.name);
      if (ra === null) return 1;
      if (rb === null) return -1;
      if (rb !== ra) return rb - ra;
      return b.ratings.count - a.ratings.count;
    });
  } else if (sort === 'activity') {
    for (const s of list) s.lastActivity = await lastActivity(s);
    list.sort((a, b) => b.lastActivity - a.lastActivity);
  }
  return list;
};

export const getAllSpots = async () => searchSpots({sort: 'name'});

// Home page: a few spaces with the most recent activity
export const getRecentlyActiveSpots = async (limit = 5) => {
  const list = await searchSpots({sort: 'activity'});
  return list.slice(0, limit);
};

export const getSpotsByUser = async (userId) => {
  userId = checkId(userId, 'User ID');
  const spotCollection = await studySpots();
  const list = await spotCollection.find({createdBy: new ObjectId(userId)}).sort({createdAt: -1}).toArray();
  return list.map(toOutput);
};

export const getSpotsByIds = async (ids) => {
  const valid = ids.map((id) => checkId(id, 'Study space ID'));
  const spotCollection = await studySpots();
  const list = await spotCollection.find({_id: {$in: valid.map((id) => new ObjectId(id))}}).toArray();
  return enrich(list.map(toOutput));
};

// Everything the detail page needs in one call.
// reviewSort: newest | highest | lowest | helpful (see data/reviews.js)
// Unknown sort values fall back to newest instead of showing an error page.
export const getSpotDetails = async (spotId, viewerId = null, reviewSort = 'newest') => {
  if (!reviewData.REVIEW_SORTS.includes(reviewSort)) reviewSort = 'newest';
  const spot = await getSpotById(spotId);
  const [ratings, crowdStatus, crowdHistory, reviewList, threads, activeNotices, isFavorite, viewerReview] =
    await Promise.all([
      reviewData.getRatingSummary(spot._id),
      checkInData.getCurrentStatus(spot._id),
      checkInData.getHistoryBySpot(spot._id, 10),
      reviewData.getReviewsBySpot(spot._id, reviewSort),
      commentData.getThreadsBySpot(spot._id),
      noticeData.getActiveNoticesBySpot(spot._id),
      userData.isFavorite(viewerId, spot._id),
      reviewData.getUserReviewForSpot(viewerId, spot._id)
    ]);

  // Author names for reviews / comments / check-ins / notices (one query)
  const authorIds = [
    spot.createdBy,
    ...reviewList.map((r) => r.userId),
    ...threads.map((t) => t.userId),
    ...threads.flatMap((t) => t.replies.map((r) => r.userId)),
    ...crowdHistory.map((c) => c.userId),
    ...activeNotices.map((n) => n.userId)
  ];
  const authors = await userData.getUserMap(authorIds);
  const attach = (item) => {
    item.author = authors[item.userId] || {displayName: 'Unknown user', username: ''};
    return item;
  };
  reviewList.forEach((r) => {
    attach(r);
    r.viewerFoundHelpful = !!viewerId && r.helpfulBy.includes(viewerId);
  });
  threads.forEach((t) => {
    attach(t);
    t.replies.forEach(attach);
  });
  crowdHistory.forEach(attach);
  activeNotices.forEach(attach);
  spot.contributor = authors[spot.createdBy] || {displayName: 'Unknown user', username: ''};

  return {
    spot,
    ratings,
    crowdStatus,
    crowdHistory,
    reviews: reviewList,
    threads,
    activeNotices,
    isFavorite,
    viewerReview,
    reviewSort
  };
};

// Only the contributor (or an admin) may edit. Changing basic info updates updatedAt.
export const updateSpot = async (spotId, userId, fields, isAdmin = false, confirmNotDuplicate = false) => {
  spotId = checkId(spotId, 'Study space ID');
  userId = checkId(userId, 'User ID');
  const cleaned = validateSpotFields(fields);

  const spotCollection = await studySpots();
  const existing = await spotCollection.findOne({_id: new ObjectId(spotId)});
  if (!existing) throw new NotFoundError('Study space not found');
  if (existing.createdBy.toString() !== userId && !isAdmin) {
    throw new ForbiddenError('Only the contributor who submitted this space can edit it');
  }

  const duplicate = await findDuplicate(cleaned.building, cleaned.roomOrArea, spotId);
  if (duplicate && !confirmNotDuplicate) {
    const err = new ValidationError(
      `Another listing already uses ${duplicate.building} - ${duplicate.roomOrArea} ("${duplicate.name}"). Confirm that this space is different before saving.`
    );
    err.duplicate = duplicate;
    throw err;
  }

  const updateInfo = await spotCollection.updateOne(
    {_id: existing._id},
    {
      $set: {
        ...cleaned,
        duplicateKey: normalizeKey(cleaned.building, cleaned.roomOrArea),
        updatedAt: new Date()
      }
    }
  );
  if (!updateInfo.acknowledged) throw new Error('Could not update the study space');
  return toOutput(await spotCollection.findOne({_id: existing._id}));
};

// Removing a space removes its reviews, comments, check-ins, notices, reports
// and takes it out of every user's favorites (handled in order, no transaction needed).
export const deleteSpot = async (spotId, userId, isAdmin = false) => {
  spotId = checkId(spotId, 'Study space ID');
  userId = checkId(userId, 'User ID');
  const spotCollection = await studySpots();
  const existing = await spotCollection.findOne({_id: new ObjectId(spotId)});
  if (!existing) throw new NotFoundError('Study space not found');
  if (existing.createdBy.toString() !== userId && !isAdmin) {
    throw new ForbiddenError('Only the contributor who submitted this space can remove it');
  }

  await reviewData.deleteReviewsForSpot(spotId);
  await commentData.deleteCommentsForSpot(spotId);
  await checkInData.deleteCheckInsForSpot(spotId);
  await noticeData.deleteNoticesForSpot(spotId);
  await reportData.deleteReportsForSpot(spotId);
  await userData.removeSpotFromAllFavorites(spotId);

  const deleteInfo = await spotCollection.deleteOne({_id: existing._id});
  if (deleteInfo.deletedCount !== 1) throw new Error('Could not delete the study space');
  return {deleted: true, name: existing.name};
};
