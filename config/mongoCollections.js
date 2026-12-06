import {dbConnection} from './mongoConnection.js';

/* One reference to each collection per app (same pattern as the labs) */
const getCollectionFn = (collection) => {
  let _col = undefined;
  return async () => {
    if (!_col) {
      const db = await dbConnection();
      _col = await db.collection(collection);
    }
    return _col;
  };
};

export const users = getCollectionFn('users');
export const studySpots = getCollectionFn('studySpots');
export const reviews = getCollectionFn('reviews');
export const comments = getCollectionFn('comments');
export const crowdCheckIns = getCollectionFn('crowdCheckIns');
export const notices = getCollectionFn('notices');
export const reports = getCollectionFn('reports');
