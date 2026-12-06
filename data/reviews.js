// Reviews: one review per user per study space, four 1-5 ratings.
import {ObjectId} from 'mongodb';
import {reviews, studySpots} from '../config/mongoCollections.js';
import {
  ValidationError,
  NotFoundError,
  ForbiddenError,
  checkId,
  checkString,
  checkRating,
  clean,
  roundOne
} from '../helpers.js';

const toOutput = (r) => ({
  ...r,
  _id: r._id.toString(),
  spotId: r.spotId.toString(),
  userId: r.userId.toString(),
  edited: r.updatedAt.getTime() !== r.createdAt.getTime()
});

const validateRatings = (ratings) => {
  if (!ratings || typeof ratings !== 'object') {
    throw new ValidationError('Ratings must be supplied');
  }
  return {
    quietness: checkRating(ratings.quietness, 'Quietness'),
    seating: checkRating(ratings.seating, 'Seating'),
    outlets: checkRating(ratings.outlets, 'Outlets'),
    overall: checkRating(ratings.overall, 'Overall')
  };
};

export const createReview = async (spotId, userId, text, ratings) => {
  spotId = checkId(spotId, 'Study space ID');
  userId = checkId(userId, 'User ID');
  text = clean(checkString(text, 'Review text', {min: 1, max: 2000}));
  ratings = validateRatings(ratings);

  const spotCollection = await studySpots();
  if (!(await spotCollection.findOne({_id: new ObjectId(spotId)}, {projection: {_id: 1}}))) {
    throw new NotFoundError('Study space not found');
  }

  const reviewCollection = await reviews();
  // Instructor feedback #2: enforce one-review-per-user-per-spot in MongoDB itself
  await reviewCollection.createIndex({spotId: 1, userId: 1}, {unique: true});
  await reviewCollection.createIndex({spotId: 1, createdAt: -1});
  await reviewCollection.createIndex({userId: 1});

  const now = new Date();
  let insertInfo;
  try {
    insertInfo = await reviewCollection.insertOne({
      spotId: new ObjectId(spotId),
      userId: new ObjectId(userId),
      text,
      ratings,
      createdAt: now,
      updatedAt: now
    });
  } catch (e) {
    if (e && e.code === 11000) {
      throw new ValidationError('You have already reviewed this study space. Edit your existing review instead.');
    }
    throw e;
  }
  if (!insertInfo.acknowledged) throw new Error('Could not add the review');
  return toOutput(await reviewCollection.findOne({_id: insertInfo.insertedId}));
};

export const getReviewById = async (reviewId) => {
  reviewId = checkId(reviewId, 'Review ID');
  const reviewCollection = await reviews();
  const review = await reviewCollection.findOne({_id: new ObjectId(reviewId)});
  if (!review) throw new NotFoundError('Review not found');
  return toOutput(review);
};

export const getReviewsBySpot = async (spotId) => {
  spotId = checkId(spotId, 'Study space ID');
  const reviewCollection = await reviews();
  const list = await reviewCollection
    .find({spotId: new ObjectId(spotId)})
    .sort({createdAt: -1})
    .toArray();
  return list.map(toOutput);
};

export const getReviewsByUser = async (userId) => {
  userId = checkId(userId, 'User ID');
  const reviewCollection = await reviews();
  const list = await reviewCollection
    .find({userId: new ObjectId(userId)})
    .sort({createdAt: -1})
    .toArray();
  return list.map(toOutput);
};

export const getUserReviewForSpot = async (userId, spotId) => {
  if (!userId) return null;
  userId = checkId(userId, 'User ID');
  spotId = checkId(spotId, 'Study space ID');
  const reviewCollection = await reviews();
  const r = await reviewCollection.findOne({userId: new ObjectId(userId), spotId: new ObjectId(spotId)});
  return r ? toOutput(r) : null;
};

// Only the author may edit.
export const updateReview = async (reviewId, userId, text, ratings) => {
  reviewId = checkId(reviewId, 'Review ID');
  userId = checkId(userId, 'User ID');
  text = clean(checkString(text, 'Review text', {min: 1, max: 2000}));
  ratings = validateRatings(ratings);

  const reviewCollection = await reviews();
  const existing = await reviewCollection.findOne({_id: new ObjectId(reviewId)});
  if (!existing) throw new NotFoundError('Review not found');
  if (existing.userId.toString() !== userId) {
    throw new ForbiddenError('You can only edit your own review');
  }
  const updateInfo = await reviewCollection.updateOne(
    {_id: existing._id},
    {$set: {text, ratings, updatedAt: new Date()}}
  );
  if (!updateInfo.acknowledged) throw new Error('Could not update the review');
  return toOutput(await reviewCollection.findOne({_id: existing._id}));
};

// Author or admin may delete.
export const deleteReview = async (reviewId, userId, isAdmin = false) => {
  reviewId = checkId(reviewId, 'Review ID');
  userId = checkId(userId, 'User ID');
  const reviewCollection = await reviews();
  const existing = await reviewCollection.findOne({_id: new ObjectId(reviewId)});
  if (!existing) throw new NotFoundError('Review not found');
  if (existing.userId.toString() !== userId && !isAdmin) {
    throw new ForbiddenError('You can only delete your own review');
  }
  const deleteInfo = await reviewCollection.deleteOne({_id: existing._id});
  if (deleteInfo.deletedCount !== 1) throw new Error('Could not delete the review');
  return {deleted: true, spotId: existing.spotId.toString()};
};

export const deleteReviewsForSpot = async (spotId) => {
  spotId = checkId(spotId, 'Study space ID');
  const reviewCollection = await reviews();
  await reviewCollection.deleteMany({spotId: new ObjectId(spotId)});
};

// ---------- rating summaries (computed in plain JS, no aggregation pipeline) ----------
const emptySummary = () => ({
  count: 0,
  quietness: null,
  seating: null,
  outlets: null,
  overall: null,
  lastReviewAt: null
});

const summarize = (list) => {
  if (list.length === 0) return emptySummary();
  const sums = {quietness: 0, seating: 0, outlets: 0, overall: 0};
  let lastReviewAt = null;
  for (const r of list) {
    for (const k of Object.keys(sums)) sums[k] += r.ratings[k];
    if (!lastReviewAt || r.updatedAt > lastReviewAt) lastReviewAt = r.updatedAt;
  }
  const n = list.length;
  return {
    count: n,
    quietness: roundOne(sums.quietness / n),
    seating: roundOne(sums.seating / n),
    outlets: roundOne(sums.outlets / n),
    overall: roundOne(sums.overall / n),
    lastReviewAt
  };
};

export const getRatingSummary = async (spotId) => {
  spotId = checkId(spotId, 'Study space ID');
  const reviewCollection = await reviews();
  const list = await reviewCollection.find({spotId: new ObjectId(spotId)}).toArray();
  return summarize(list);
};

// {spotIdString: summary} for many spots at once (used by the directory page)
export const getRatingSummaries = async (spotIds) => {
  const result = {};
  for (const id of spotIds) result[id.toString()] = emptySummary();
  if (spotIds.length === 0) return result;

  const reviewCollection = await reviews();
  const list = await reviewCollection
    .find({spotId: {$in: spotIds.map((id) => new ObjectId(id.toString()))}})
    .toArray();

  const grouped = {};
  for (const r of list) {
    const key = r.spotId.toString();
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(r);
  }
  for (const key of Object.keys(grouped)) result[key] = summarize(grouped[key]);
  return result;
};
