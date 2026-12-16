// Crowd check-ins: time-limited reports (2 hours) that are never deleted,
// so expired ones can still feed the crowd trends (instructor feedback #1).
import {ObjectId} from 'mongodb';
import {crowdCheckIns, studySpots} from '../config/mongoCollections.js';
import {
  ValidationError,
  NotFoundError,
  checkId,
  checkEnum,
  CROWD_LEVELS,
  CROWD_WINDOW_MS,
  CHECKIN_COOLDOWN_MS,
  TREND_DAYS,
  nyWeekdayAndHour,
  roundOne,
  capitalize
} from '../helpers.js';

const toOutput = (c, now = new Date()) => ({
  ...c,
  _id: c._id.toString(),
  spotId: c.spotId.toString(),
  userId: c.userId.toString(),
  crowdLevelLabel: capitalize(c.crowdLevel),
  expired: c.expiresAt <= now
});

export const createCheckIn = async (spotId, userId, crowdLevel) => {
  spotId = checkId(spotId, 'Study space ID');
  userId = checkId(userId, 'User ID');
  crowdLevel = checkEnum(crowdLevel, CROWD_LEVELS, 'Crowd level');

  const spotCollection = await studySpots();
  if (!(await spotCollection.findOne({_id: new ObjectId(spotId)}, {projection: {_id: 1}}))) {
    throw new NotFoundError('Study space not found');
  }

  const checkInCollection = await crowdCheckIns();
  await checkInCollection.createIndex({spotId: 1, createdAt: -1});
  await checkInCollection.createIndex({userId: 1});

  // Cooldown: one report per user per space every 15 minutes (prevents spamming trends)
  const now = new Date();
  const recent = await checkInCollection.findOne({
    spotId: new ObjectId(spotId),
    userId: new ObjectId(userId),
    createdAt: {$gt: new Date(now.getTime() - CHECKIN_COOLDOWN_MS)}
  });
  if (recent) {
    throw new ValidationError('You already reported this space in the last 15 minutes. Please wait before reporting again.');
  }

  const insertInfo = await checkInCollection.insertOne({
    spotId: new ObjectId(spotId),
    userId: new ObjectId(userId),
    crowdLevel,
    createdAt: now,
    expiresAt: new Date(now.getTime() + CROWD_WINDOW_MS)
  });
  if (!insertInfo.acknowledged) throw new Error('Could not add the crowd report');
  return toOutput(await checkInCollection.findOne({_id: insertInfo.insertedId}), now);
};

// Newest report that has not expired, or null -> "No recent reports".
export const getCurrentStatus = async (spotId) => {
  spotId = checkId(spotId, 'Study space ID');
  const checkInCollection = await crowdCheckIns();
  const now = new Date();
  const latest = await checkInCollection
    .find({spotId: new ObjectId(spotId), createdAt: {$lte: now}, expiresAt: {$gt: now}})
    .sort({createdAt: -1, _id: -1})
    .limit(1)
    .toArray();
  return latest.length ? toOutput(latest[0], now) : null;
};

// {spotIdString: status|null} for many spots (directory / compare pages)
export const getCurrentStatuses = async (spotIds) => {
  const result = {};
  for (const id of spotIds) result[id.toString()] = null;
  if (spotIds.length === 0) return result;

  const checkInCollection = await crowdCheckIns();
  const now = new Date();
  const list = await checkInCollection
    .find({
      spotId: {$in: spotIds.map((id) => new ObjectId(id.toString()))},
      createdAt: {$lte: now},
      expiresAt: {$gt: now}
    })
    .sort({createdAt: -1, _id: -1})
    .toArray();
  for (const c of list) {
    const key = c.spotId.toString();
    if (!result[key]) result[key] = toOutput(c, now); // first seen = newest
  }
  return result;
};

export const getHistoryBySpot = async (spotId, limit = 20) => {
  spotId = checkId(spotId, 'Study space ID');
  const checkInCollection = await crowdCheckIns();
  const list = await checkInCollection
    .find({spotId: new ObjectId(spotId)})
    .sort({createdAt: -1, _id: -1})
    .limit(limit)
    .toArray();
  const now = new Date();
  return list.map((c) => toOutput(c, now));
};

export const getCheckInsByUser = async (userId) => {
  userId = checkId(userId, 'User ID');
  const checkInCollection = await crowdCheckIns();
  const list = await checkInCollection.find({userId: new ObjectId(userId)}).sort({createdAt: -1}).toArray();
  const now = new Date();
  return list.map((c) => toOutput(c, now));
};

export const getLatestCheckInTime = async (spotId) => {
  spotId = checkId(spotId, 'Study space ID');
  const checkInCollection = await crowdCheckIns();
  const latest = await checkInCollection.find({spotId: new ObjectId(spotId)}).sort({createdAt: -1}).limit(1).toArray();
  return latest.length ? latest[0].createdAt : null;
};

export const deleteCheckInsForSpot = async (spotId) => {
  spotId = checkId(spotId, 'Study space ID');
  const checkInCollection = await crowdCheckIns();
  await checkInCollection.deleteMany({spotId: new ObjectId(spotId)});
};

// summary of crowd reports from last 24 hours
export const getLast24HourSummary = async (spotId) => {
  spotId = checkId(spotId, 'Study space ID');
  const checkInCollection = await crowdCheckIns();

  const now = new Date();
  const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const list = await checkInCollection
    .find({
      spotId: new ObjectId(spotId),
      createdAt: {$gte: since, $lte: now}
    })
    .toArray();

  const summary = {
    total: list.length,
    low: 0,
    moderate: 0,
    busy: 0
  };

  for (const c of list) {
    summary[c.crowdLevel] += 1;
  }

  return summary;
};

// ---------- crowd trends ----------
// Groups the last 28 days of reports (expired ones included) by New York
// weekday and hour. Plain JS loops, no aggregation pipeline.
const SCORE = {low: 1, moderate: 2, busy: 3};
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const HOURS = [];
for (let h = 7; h <= 23; h++) HOURS.push(h); // campus hours shown: 7am - 11pm

const hourLabel = (h) => {
  const suffix = h >= 12 ? 'pm' : 'am';
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${twelve}${suffix}`;
};

export const getTrends = async (spotId) => {
  spotId = checkId(spotId, 'Study space ID');
  const checkInCollection = await crowdCheckIns();
  const since = new Date(Date.now() - TREND_DAYS * 24 * 60 * 60 * 1000);
  const list = await checkInCollection
    .find({spotId: new ObjectId(spotId), createdAt: {$gte: since}})
    .toArray();

  // buckets[weekday][hour] = {low, moderate, busy, count, sum}
  const buckets = {};
  for (let d = 0; d < 7; d++) {
    buckets[d] = {};
    for (const h of HOURS) buckets[d][h] = {low: 0, moderate: 0, busy: 0, count: 0, sum: 0};
  }
  for (const c of list) {
    const {weekday, hour} = nyWeekdayAndHour(c.createdAt);
    if (!buckets[weekday] || !buckets[weekday][hour]) continue; // outside displayed hours
    const b = buckets[weekday][hour];
    b[c.crowdLevel] += 1;
    b.count += 1;
    b.sum += SCORE[c.crowdLevel];
  }

  // Build a table the view can loop over, plus "busiest / quietest" summary.
  let busiest = null;
  let quietest = null;
  const rows = WEEKDAYS.map((name, d) => ({
    weekday: name,
    cells: HOURS.map((h) => {
      const b = buckets[d][h];
      const cell = {hour: h, hourLabel: hourLabel(h), count: b.count, low: b.low, moderate: b.moderate, busy: b.busy};
      if (b.count === 0) {
        cell.label = 'No reports';
        cell.level = 'none';
      } else if (b.count < 3) {
        cell.label = 'Insufficient reports';
        cell.level = 'few';
      } else {
        cell.mean = roundOne(b.sum / b.count);
        cell.level = cell.mean < 1.67 ? 'low' : cell.mean < 2.34 ? 'moderate' : 'busy';
        cell.label = `${capitalize(cell.level)} (${cell.mean})`;
        if (!busiest || cell.mean > busiest.mean) busiest = {weekday: name, hourLabel: cell.hourLabel, mean: cell.mean};
        if (!quietest || cell.mean < quietest.mean) quietest = {weekday: name, hourLabel: cell.hourLabel, mean: cell.mean};
      }
      return cell;
    })
  }));

  return {
    days: TREND_DAYS,
    totalReports: list.length,
    hours: HOURS.map((h) => ({hour: h, hourLabel: hourLabel(h)})),
    rows,
    busiest,
    quietest
  };
};
