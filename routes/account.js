// Account page, favorites, and personal submissions.
import {Router} from 'express';
import {userData, spotData, reviewData, commentData, checkInData} from '../data/index.js';
import {requireAuthentication, requireAuthenticationJson} from '../middleware.js';
import {renderError, jsonError, markFavorites} from './routeHelpers.js';

const router = Router();

router.get('/', requireAuthentication, async (req, res) => {
  try {
    const userId = req.session.user._id;
    const [user, mySpots, myReviews, myComments, myCheckIns] = await Promise.all([
      userData.getUserById(userId),
      spotData.getSpotsByUser(userId),
      reviewData.getReviewsByUser(userId),
      commentData.getCommentsByUser(userId),
      checkInData.getCheckInsByUser(userId)
    ]);

    // Attach spot names to reviews / comments / check-ins for display
    const spotIds = [...new Set([...myReviews, ...myComments, ...myCheckIns].map((x) => x.spotId))];
    const spots = spotIds.length ? await spotData.getSpotsByIds(spotIds) : [];
    const spotName = {};
    for (const s of spots) spotName[s._id] = s.name;
    const withName = (x) => ({...x, spotName: spotName[x.spotId] || 'Removed study space'});

    res.render('account/index', {
      title: 'My account',
      account: user,
      favoriteCount: user.favoriteSpotIds.length,
      mySpots,
      myReviews: myReviews.map(withName),
      myComments: myComments.map(withName),
      myCheckIns: myCheckIns.slice(0, 20).map(withName),
      hasSpots: mySpots.length > 0,
      hasReviews: myReviews.length > 0,
      hasComments: myComments.length > 0,
      hasCheckIns: myCheckIns.length > 0
    });
  } catch (e) {
    renderError(res, e);
  }
});

router.get('/favorites', requireAuthentication, async (req, res) => {
  try {
    const ids = await userData.getFavoriteSpotIds(req.session.user._id);
    const spots = ids.length ? await spotData.getSpotsByIds(ids) : [];
    spots.sort((a, b) => a.name.localeCompare(b.name));
    await markFavorites(req, spots);
    res.render('account/favorites', {title: 'My favorites', spots, hasSpots: spots.length > 0});
  } catch (e) {
    renderError(res, e);
  }
});

router.post('/password', requireAuthenticationJson, async (req, res) => {
  try {
    const {currentPassword, newPassword, confirmPassword} = req.body;
    if (newPassword !== confirmPassword) {
      return res.status(400).json({error: 'New passwords do not match'});
    }
    res.json(await userData.changePassword(req.session.user._id, currentPassword, newPassword));
  } 
  catch (e) {
    jsonError(res, e);
  }
});

export default router;
