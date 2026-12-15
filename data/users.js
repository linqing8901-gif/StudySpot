// Users: accounts, authentication, favorites.
import bcrypt from 'bcrypt';
import {ObjectId} from 'mongodb';
import {users, studySpots} from '../config/mongoCollections.js';
import {
  ValidationError,
  NotFoundError,
  checkName,
  checkUsername,
  checkEmail,
  checkPassword,
  checkLoginPassword,
  checkId,
  checkEnum,
  ROLES
} from '../helpers.js';

const SALT_ROUNDS = 12;

// Strip the password hash before anything leaves the data layer.
const publicUser = (user) => {
  if (!user) return null;
  const {hashedPassword, ...rest} = user;
  rest._id = rest._id.toString();
  rest.favoriteSpotIds = (rest.favoriteSpotIds || []).map((id) => id.toString());
  return rest;
};

export const createUser = async (firstName, lastName, username, email, password, role = 'user') => {
  firstName = checkName(firstName, 'First name');
  lastName = checkName(lastName, 'Last name');
  username = checkUsername(username);
  email = checkEmail(email);
  password = checkPassword(password);
  role = checkEnum(role, ROLES, 'Role');

  const userCollection = await users();
  await userCollection.createIndex({username: 1}, {unique: true});
  await userCollection.createIndex({email: 1}, {unique: true});

  if (await userCollection.findOne({username})) {
    throw new ValidationError('There is already a user with that username');
  }
  if (await userCollection.findOne({email})) {
    throw new ValidationError('There is already a user with that email address');
  }

  const now = new Date();
  const newUser = {
    firstName,
    lastName,
    username,
    email,
    hashedPassword: await bcrypt.hash(password, SALT_ROUNDS),
    role,
    favoriteSpotIds: [],
    createdAt: now,
    updatedAt: now
  };

  let insertInfo;
  try {
    insertInfo = await userCollection.insertOne(newUser);
  } catch (e) {
    if (e && e.code === 11000) {
      throw new ValidationError('That username or email is already taken');
    }
    throw e;
  }
  if (!insertInfo.acknowledged || !insertInfo.insertedId) {
    throw new Error('Could not create the user');
  }
  return publicUser(await userCollection.findOne({_id: insertInfo.insertedId}));
};

export const authenticateUser = async (username, password) => {
  username = checkUsername(username);
  password = checkLoginPassword(password);

  const userCollection = await users();
  const user = await userCollection.findOne({username});
  if (!user) throw new ValidationError('Either the username or password is invalid');

  const ok = await bcrypt.compare(password, user.hashedPassword);
  if (!ok) throw new ValidationError('Either the username or password is invalid');

  return publicUser(user);
};

export const getUserById = async (id) => {
  id = checkId(id, 'User ID');
  const userCollection = await users();
  const user = await userCollection.findOne({_id: new ObjectId(id)});
  if (!user) throw new NotFoundError('User not found');
  return publicUser(user);
};

// Used by views that need author names: returns {idString: {firstName, lastName, username}}
export const getUserMap = async (ids) => {
  const unique = [...new Set(ids.map((id) => id.toString()))].filter((id) => ObjectId.isValid(id));
  if (unique.length === 0) return {};
  const userCollection = await users();
  const found = await userCollection
    .find({_id: {$in: unique.map((id) => new ObjectId(id))}})
    .project({firstName: 1, lastName: 1, username: 1})
    .toArray();
  const map = {};
  for (const u of found) {
    map[u._id.toString()] = {
      firstName: u.firstName,
      lastName: u.lastName,
      username: u.username,
      displayName: `${u.firstName} ${u.lastName}`
    };
  }
  return map;
};

// ---------- favorites ----------
export const addFavorite = async (userId, spotId) => {
  userId = checkId(userId, 'User ID');
  spotId = checkId(spotId, 'Study space ID');

  const spotCollection = await studySpots();
  const spot = await spotCollection.findOne({_id: new ObjectId(spotId)});
  if (!spot) throw new NotFoundError('Study space not found');

  const userCollection = await users();
  // $addToSet keeps the array free of duplicates
  const updateInfo = await userCollection.updateOne(
    {_id: new ObjectId(userId)},
    {$addToSet: {favoriteSpotIds: new ObjectId(spotId)}, $set: {updatedAt: new Date()}}
  );
  if (updateInfo.matchedCount !== 1) throw new NotFoundError('User not found');
  return {favorited: true};
};

export const removeFavorite = async (userId, spotId) => {
  userId = checkId(userId, 'User ID');
  spotId = checkId(spotId, 'Study space ID');
  const userCollection = await users();
  const updateInfo = await userCollection.updateOne(
    {_id: new ObjectId(userId)},
    {$pull: {favoriteSpotIds: new ObjectId(spotId)}, $set: {updatedAt: new Date()}}
  );
  if (updateInfo.matchedCount !== 1) throw new NotFoundError('User not found');
  return {favorited: false};
};

export const isFavorite = async (userId, spotId) => {
  if (!userId) return false;
  userId = checkId(userId, 'User ID');
  spotId = checkId(spotId, 'Study space ID');
  const userCollection = await users();
  const user = await userCollection.findOne(
    {_id: new ObjectId(userId), favoriteSpotIds: new ObjectId(spotId)},
    {projection: {_id: 1}}
  );
  return !!user;
};

export const getFavoriteSpotIds = async (userId) => {
  const user = await getUserById(userId);
  return user.favoriteSpotIds;
};

// Called when a study space is deleted: remove it from everybody's favorites.
export const removeSpotFromAllFavorites = async (spotId) => {
  spotId = checkId(spotId, 'Study space ID');
  const userCollection = await users();
  await userCollection.updateMany(
    {favoriteSpotIds: new ObjectId(spotId)},
    {$pull: {favoriteSpotIds: new ObjectId(spotId)}}
  );
};

//Changing the user's password
export const changePassword = async (userId, currentPassword, newPassword) => {
  userId = checkId(userId, 'User ID');
  currentPassword = checkLoginPassword(currentPassword);
  newPassword = checkPassword(newPassword);

  const userCollection = await users();
  const user = await userCollection.findOne({_id: new ObjectId(userId)});
  if (!user){
    throw new NotFoundError('User not found');
  }

  const ok = await bcrypt.compare(currentPassword, user.hashedPassword);
  if (!ok){
    throw new ValidationError('Your current password is incorrect');
  }
  if (currentPassword === newPassword) {
    throw new ValidationError('The new password must be different');
  }

  await userCollection.updateOne(
    {_id: user._id},
    {$set: {hashedPassword: await bcrypt.hash(newPassword, SALT_ROUNDS), updatedAt: new Date()}}
  );
  return {changed: true};
};