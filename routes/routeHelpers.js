// Small helpers shared by every route file.
import {userData} from '../data/index.js';

// Maps our error classes to HTTP status codes.
export const statusFor = (e) => {
  if (e && e.name === 'ValidationError') return 400;
  if (e && e.name === 'NotFoundError') return 404;
  if (e && e.name === 'ForbiddenError') return 403;
  return 500;
};

// Message safe to show the user (500s hide internal details).
export const messageFor = (e) => {
  const status = statusFor(e);
  if (status === 500) {
    console.error(e);
    return 'Something went wrong on our end. Please try again.';
  }
  return e.message;
};

// Render the error page.
export const renderError = (res, e, title = 'Error') => {
  const status = statusFor(e);
  return res.status(status).render('error', {title, status, error: messageFor(e)});
};

// Answer an AJAX request with JSON.
export const jsonError = (res, e) => {
  const status = statusFor(e);
  const body = {error: messageFor(e)};
  if (e && e.duplicate) body.duplicate = e.duplicate;
  return res.status(status).json(body);
};

// Reads the four ratings out of a form body.
export const ratingsFromBody = (body) => ({
  quietness: body.quietness,
  seating: body.seating,
  outlets: body.outlets,
  overall: body.overall
});

// Turns submitted fields back into the shape the form template expects
// (so a failed submit re-populates every select and checkbox correctly).
export const spotFormFromFields = (fields) => {
  const toBool = (v) => (v === 'true' ? true : v === 'false' ? false : null);
  return {
    ...fields,
    studyTypes: [].concat(fields.studyTypes || []),
    wifi: toBool(fields.wifi),
    wheelchairAccessible: toBool(fields.wheelchairAccessible),
    whiteboard: toBool(fields.whiteboard)
  };
};

// Reads study space fields out of a form body.
export const spotFieldsFromBody = (body) => ({
  name: body.name,
  building: body.building,
  roomOrArea: body.roomOrArea,
  description: body.description,
  studyTypes: body.studyTypes,
  noiseLevel: body.noiseLevel,
  outletAvailability: body.outletAvailability,
  wifi: body.wifi,
  wheelchairAccessible: body.wheelchairAccessible,
  whiteboard: body.whiteboard
});

// Sets spot.isFavorite on each spot for the logged-in user (for card use)
export const markFavorites = async (req, spots) => {
  if (!req.session.user) return spots;
  const ids = new Set(await userData.getFavoriteSpotIds(req.session.user._id));
  for (const s of spots) s.isFavorite = ids.has(s._id);
  return spots;
};