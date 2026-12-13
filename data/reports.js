// Extra feature: content reporting. Users flag a spot, review, or comment;
// admins see open reports and resolve them (dismiss, or remove the content).
import {ObjectId} from 'mongodb';
import {reports, studySpots, reviews, comments} from '../config/mongoCollections.js';
import {
  ValidationError,
  NotFoundError,
  checkId,
  checkString,
  checkEnum,
  clean,
  REPORT_REASONS,
  REPORT_TARGETS,
  capitalize
} from '../helpers.js';

const toOutput = (r) => ({
  ...r,
  _id: r._id.toString(),
  targetId: r.targetId.toString(),
  spotId: r.spotId.toString(),
  reporterId: r.reporterId.toString(),
  resolvedBy: r.resolvedBy ? r.resolvedBy.toString() : null,
  reasonLabel: capitalize(r.reason),
  targetTypeLabel: capitalize(r.targetType)
});

const targetCollection = async (targetType) => {
  if (targetType === 'spot') return studySpots();
  if (targetType === 'review') return reviews();
  return comments();
};

export const createReport = async (targetType, targetId, reporterId, reason, details) => {
  targetType = checkEnum(targetType, REPORT_TARGETS, 'Report target');
  targetId = checkId(targetId, 'Target ID');
  reporterId = checkId(reporterId, 'User ID');
  reason = checkEnum(reason, REPORT_REASONS, 'Reason');
  details = details && details.trim().length ? clean(checkString(details, 'Details', {min: 1, max: 500})) : '';

  const col = await targetCollection(targetType);
  const target = await col.findOne({_id: new ObjectId(targetId)});
  if (!target) throw new NotFoundError('The reported content does not exist');
  const spotId = targetType === 'spot' ? target._id : target.spotId;

  const reportCollection = await reports();
  await reportCollection.createIndex({status: 1, createdAt: -1});

  const existing = await reportCollection.findOne({
    targetType,
    targetId: new ObjectId(targetId),
    reporterId: new ObjectId(reporterId),
    status: 'open'
  });
  if (existing) throw new ValidationError('You have already reported this content');

  const insertInfo = await reportCollection.insertOne({
    targetType,
    targetId: new ObjectId(targetId),
    spotId,
    reporterId: new ObjectId(reporterId),
    reason,
    details,
    status: 'open', // open | dismissed | removed
    createdAt: new Date(),
    resolvedAt: null,
    resolvedBy: null
  });
  if (!insertInfo.acknowledged) throw new Error('Could not submit the report');
  return toOutput(await reportCollection.findOne({_id: insertInfo.insertedId}));
};

export const getReportById = async (reportId) => {
  reportId = checkId(reportId, 'Report ID');
  const reportCollection = await reports();
  const r = await reportCollection.findOne({_id: new ObjectId(reportId)});
  if (!r) throw new NotFoundError('Report not found');
  return toOutput(r);
};

// Adds spotName and a short preview of the reported content, so the admin can decide
// without opening every page. Content that no longer exists gets a clear label.
const shorten = (text, max = 140) => (text.length > max ? `${text.slice(0, max - 3)}...` : text);

const attachPreviews = async (list) => {
  const spotCol = await studySpots();
  const reviewCol = await reviews();
  const commentCol = await comments();
  for (const r of list) {
    const spot = await spotCol.findOne({_id: new ObjectId(r.spotId)}, {projection: {name: 1}});
    r.spotName = spot ? spot.name : 'Deleted space';
    if (r.targetType === 'spot') {
      r.preview = spot ? spot.name : '(space no longer exists)';
    } else if (r.targetType === 'review') {
      const review = await reviewCol.findOne({_id: new ObjectId(r.targetId)}, {projection: {text: 1}});
      r.preview = review ? shorten(review.text) : '(review no longer exists)';
    } else {
      const comment = await commentCol.findOne({_id: new ObjectId(r.targetId)}, {projection: {text: 1, isDeleted: 1}});
      if (!comment) r.preview = '(comment no longer exists)';
      else r.preview = comment.isDeleted ? '(comment was deleted by its author)' : shorten(comment.text);
    }
  }
  return list;
};

export const getOpenReports = async () => {
  const reportCollection = await reports();
  const list = await reportCollection.find({status: 'open'}).sort({createdAt: -1}).toArray();
  return attachPreviews(list.map(toOutput));
};

export const getResolvedReports = async (limit = 30) => {
  const reportCollection = await reports();
  const list = await reportCollection.find({status: {$ne: 'open'}}).sort({resolvedAt: -1}).limit(limit).toArray();
  return list.map(toOutput);
};

// status: 'dismissed' or 'removed'. Removing the content itself is done by the route
// (it calls the right data module), then marks the report here.
export const resolveReport = async (reportId, adminId, status) => {
  reportId = checkId(reportId, 'Report ID');
  adminId = checkId(adminId, 'User ID');
  status = checkEnum(status, ['dismissed', 'removed'], 'Resolution');
  const reportCollection = await reports();
  const existing = await reportCollection.findOne({_id: new ObjectId(reportId)});
  if (!existing) throw new NotFoundError('Report not found');
  if (existing.status !== 'open') throw new ValidationError('This report has already been resolved');
  await reportCollection.updateOne(
    {_id: existing._id},
    {$set: {status, resolvedAt: new Date(), resolvedBy: new ObjectId(adminId)}}
  );
  // Other open reports on the same content are closed with the same outcome
  await reportCollection.updateMany(
    {targetType: existing.targetType, targetId: existing.targetId, status: 'open'},
    {$set: {status, resolvedAt: new Date(), resolvedBy: new ObjectId(adminId)}}
  );
  return toOutput(await reportCollection.findOne({_id: existing._id}));
};

export const deleteReportsForSpot = async (spotId) => {
  spotId = checkId(spotId, 'Study space ID');
  const reportCollection = await reports();
  await reportCollection.deleteMany({spotId: new ObjectId(spotId)});
};
