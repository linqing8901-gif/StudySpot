// Comments and one-level replies with soft deletion (instructor feedback #3).
import {ObjectId} from 'mongodb';
import {comments, studySpots} from '../config/mongoCollections.js';
import {
  ValidationError,
  NotFoundError,
  ForbiddenError,
  checkId,
  checkString,
  clean
} from '../helpers.js';

const toOutput = (c) => ({
  ...c,
  _id: c._id.toString(),
  spotId: c.spotId.toString(),
  userId: c.userId.toString(),
  parentCommentId: c.parentCommentId ? c.parentCommentId.toString() : null,
  edited: !c.isDeleted && c.updatedAt.getTime() !== c.createdAt.getTime()
});

// parentCommentId = null -> top-level comment; otherwise a reply.
export const createComment = async (spotId, userId, text, parentCommentId = null) => {
  spotId = checkId(spotId, 'Study space ID');
  userId = checkId(userId, 'User ID');
  text = clean(checkString(text, 'Comment', {min: 1, max: 1000}));

  const spotCollection = await studySpots();
  if (!(await spotCollection.findOne({_id: new ObjectId(spotId)}, {projection: {_id: 1}}))) {
    throw new NotFoundError('Study space not found');
  }

  const commentCollection = await comments();
  await commentCollection.createIndex({spotId: 1, createdAt: 1});
  await commentCollection.createIndex({userId: 1});

  let parentId = null;
  if (parentCommentId) {
    parentCommentId = checkId(parentCommentId, 'Parent comment ID');
    const parent = await commentCollection.findOne({_id: new ObjectId(parentCommentId)});
    if (!parent) throw new NotFoundError('The comment you are replying to does not exist');
    if (parent.spotId.toString() !== spotId) {
      throw new ValidationError('Replies must be on the same study space as the parent comment');
    }
    if (parent.isDeleted) throw new ValidationError('You cannot reply to a deleted comment');
    // A reply to a reply is attached to the thread's top-level comment (one level only).
    // That top-level comment must still exist and not be deleted.
    parentId = parent._id;
    if (parent.parentCommentId) {
      const thread = await commentCollection.findOne({
        _id: parent.parentCommentId,
        spotId: parent.spotId,
        parentCommentId: null
      });
      if (!thread || thread.isDeleted) {
        throw new ValidationError('You cannot reply to a deleted thread');
      }
      parentId = thread._id;
    }
  }

  const now = new Date();
  const insertInfo = await commentCollection.insertOne({
    spotId: new ObjectId(spotId),
    userId: new ObjectId(userId),
    parentCommentId: parentId,
    text,
    isDeleted: false,
    createdAt: now,
    updatedAt: now
  });
  if (!insertInfo.acknowledged) throw new Error('Could not add the comment');
  return toOutput(await commentCollection.findOne({_id: insertInfo.insertedId}));
};

export const getCommentById = async (commentId) => {
  commentId = checkId(commentId, 'Comment ID');
  const commentCollection = await comments();
  const c = await commentCollection.findOne({_id: new ObjectId(commentId)});
  if (!c) throw new NotFoundError('Comment not found');
  return toOutput(c);
};

// Returns top-level comments, each with a `replies` array, oldest first.
export const getThreadsBySpot = async (spotId) => {
  spotId = checkId(spotId, 'Study space ID');
  const commentCollection = await comments();
  const all = await commentCollection.find({spotId: new ObjectId(spotId)}).sort({createdAt: 1}).toArray();

  const topLevel = [];
  const byId = {};
  for (const c of all) {
    if (!c.parentCommentId) {
      const out = {...toOutput(c), replies: [], replyCount: 0}; //adding reply count to ensure this is updated throughout
      byId[out._id] = out;
      topLevel.push(out);
    }
  }
  for (const c of all) {
    if (c.parentCommentId) {
      const parent = byId[c.parentCommentId.toString()];
      if (parent){
        parent.replies.push(toOutput(c));
        if(!c.isDeleted) parent.replyCount++;
      }
    }
  }
  // Hide deleted top-level comments that have no replies (nothing left to show)
  return topLevel.filter((t) => !(t.isDeleted && t.replyCount === 0));
};

export const getCommentsByUser = async (userId) => {
  userId = checkId(userId, 'User ID');
  const commentCollection = await comments();
  const list = await commentCollection
    .find({userId: new ObjectId(userId), isDeleted: false})
    .sort({createdAt: -1})
    .toArray();
  return list.map(toOutput);
};

export const updateComment = async (commentId, userId, text) => {
  commentId = checkId(commentId, 'Comment ID');
  userId = checkId(userId, 'User ID');
  text = clean(checkString(text, 'Comment', {min: 1, max: 1000}));

  const commentCollection = await comments();
  const existing = await commentCollection.findOne({_id: new ObjectId(commentId)});
  if (!existing) throw new NotFoundError('Comment not found');
  if (existing.userId.toString() !== userId) throw new ForbiddenError('You can only edit your own comments');
  if (existing.isDeleted) throw new ValidationError('A deleted comment cannot be edited');

  //adding check that isdeleted is false, just in case
  const result = await commentCollection.updateOne({_id: existing._id, isDeleted: false}, {$set: {text, updatedAt: new Date()}});
  if(!result.matchedCount) throw new ValidationError('This comment was deleted');
  return toOutput(await commentCollection.findOne({_id: existing._id}));
};

// Soft delete: text is cleared, isDeleted = true, replies stay attached.
export const deleteComment = async (commentId, userId, isAdmin = false) => {
  commentId = checkId(commentId, 'Comment ID');
  userId = checkId(userId, 'User ID');
  const commentCollection = await comments();
  const existing = await commentCollection.findOne({_id: new ObjectId(commentId)});
  if (!existing) throw new NotFoundError('Comment not found');
  if (existing.userId.toString() !== userId && !isAdmin) {
    throw new ForbiddenError('You can only delete your own comments');
  }
  await commentCollection.updateOne(
    {_id: existing._id},
    {$set: {text: '', isDeleted: true, updatedAt: new Date()}}
  );
  return {deleted: true, spotId: existing.spotId.toString()};
};

export const getLatestActiveCommentTime = async (spotId) => {
  spotId = checkId(spotId, 'Study space ID');
  const commentCollection = await comments();
  const latest = await commentCollection
    .find({spotId: new ObjectId(spotId), isDeleted: false})
    .sort({updatedAt: -1})
    .limit(1)
    .toArray();
  return latest.length ? latest[0].updatedAt : null;
};

export const deleteCommentsForSpot = async (spotId) => {
  spotId = checkId(spotId, 'Study space ID');
  const commentCollection = await comments();
  await commentCollection.deleteMany({spotId: new ObjectId(spotId)});
};
