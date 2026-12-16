// JSON endpoints used by the client-side jQuery AJAX code (public/js/*.js).
import {Router} from 'express';
import {spotData, checkInData, userData} from '../data/index.js';
import {requireAuthenticationJson} from '../middleware.js';
import {jsonError} from './routeHelpers.js';
import {formatDateTime, checkId} from '../helpers.js';

const router = Router();

// GET /api/spots/check-duplicate?building=...&roomOrArea=...&excludeId=...
// Live duplicate warning while the user fills in the submit form.
router.get('/spots/check-duplicate', async (req, res) => {
  try {
    const {building, roomOrArea, excludeId} = req.query;
    if (!building || !roomOrArea || !building.trim() || !roomOrArea.trim()) {
      return res.json({duplicate: null});
    }
    const duplicate = await spotData.findDuplicate(building, roomOrArea, excludeId || null);
    res.json({
      duplicate: duplicate
        ? {_id: duplicate._id, name: duplicate.name, building: duplicate.building, roomOrArea: duplicate.roomOrArea}
        : null
    });
  } catch (e) {
    jsonError(res, e);
  }
});

// POST /api/spots/:id/checkins  body: {crowdLevel}
router.post('/spots/:id/checkins', requireAuthenticationJson, async (req, res) => {
  try {
    const checkIn = await checkInData.createCheckIn(req.params.id, req.session.user._id, req.body.crowdLevel);
    res.json({
      checkIn: {
        ...checkIn,
        createdAtLabel: formatDateTime(checkIn.createdAt),
        expiresAtLabel: formatDateTime(checkIn.expiresAt),
        author: {displayName: `${req.session.user.firstName} ${req.session.user.lastName}`}
      }
    });
  } catch (e) {
    jsonError(res, e);
  }
});

// GET /api/spots/:id/status  -> current crowd status (used to refresh the badge)
router.get('/spots/:id/status', async (req, res) => {
  try {
    const spotId = checkId(req.params.id, 'Study space ID');
    const status = await checkInData.getCurrentStatus(spotId);
    const summary = await checkInData.getLast24HourSummary(spotId);

    res.json({
  status: status
    ? {...status, createdAtLabel: formatDateTime(status.createdAt)}
    : null,
  summary
});
  } catch (e) {
    jsonError(res, e);
  }
});

// POST /api/favorites/:spotId  -> toggles a favorite
router.post('/favorites/:spotId', requireAuthenticationJson, async (req, res) => {
  try {
    const already = await userData.isFavorite(req.session.user._id, req.params.spotId);
    const result = already
      ? await userData.removeFavorite(req.session.user._id, req.params.spotId)
      : await userData.addFavorite(req.session.user._id, req.params.spotId);
    res.json(result);
  } catch (e) {
    jsonError(res, e);
  }
});

export default router;
