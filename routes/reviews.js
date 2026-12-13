// Reviews: create (on a spot), edit, delete, "helpful" votes.
// Creating works both as a normal form post and as jQuery AJAX (JSON response).
import {Router} from 'express';
import {reviewData, spotData} from '../data/index.js';
import {requireAuthentication, requireAuthenticationJson} from '../middleware.js';
import {renderError, jsonError, ratingsFromBody} from './routeHelpers.js';
import {formatDateTime, formatDate} from '../helpers.js';

// jQuery sets X-Requested-With, so req.xhr tells AJAX calls apart from plain form posts.
const wantsJson = (req) => req.xhr || req.get('Accept') === 'application/json';

const router = Router();

// POST /reviews/spot/:spotId  -> add a review
// AJAX: answers {review, ratings} so the page can show the new review and updated averages.
const requireLogin = (req, res, next) =>
  wantsJson(req) ? requireAuthenticationJson(req, res, next) : requireAuthentication(req, res, next);

router.post('/spot/:spotId', requireLogin, async (req, res) => {
  try {
    const review = await reviewData.createReview(
      req.params.spotId,
      req.session.user._id,
      req.body.text,
      ratingsFromBody(req.body)
    );
    if (!wantsJson(req)) return res.redirect(`/spots/${req.params.spotId}#reviews`);
    const ratings = await reviewData.getRatingSummary(req.params.spotId);
    res.json({
      review: {
        ...review,
        createdAtLabel: formatDateTime(review.createdAt),
        createdDateLabel: formatDate(review.createdAt),
        author: {displayName: `${req.session.user.firstName} ${req.session.user.lastName}`}
      },
      ratings
    });
  } catch (e) {
    if (wantsJson(req)) return jsonError(res, e);
    renderError(res, e, 'Could not add review');
  }
});

// POST /reviews/:id/helpful  (AJAX) -> toggles the viewer's "helpful" vote
router.post('/:id/helpful', requireAuthenticationJson, async (req, res) => {
  try {
    const result = await reviewData.toggleHelpful(req.params.id, req.session.user._id);
    res.json(result);
  } catch (e) {
    jsonError(res, e);
  }
});

router
  .route('/:id/edit')
  .get(requireAuthentication, async (req, res) => {
    try {
      const review = await reviewData.getReviewById(req.params.id);
      if (review.userId !== req.session.user._id) {
        return res.status(403).render('error', {title: 'Permission Denied', status: 403, error: 'You can only edit your own review.'});
      }
      const spot = await spotData.getSpotById(review.spotId);
      res.render('reviews/edit', {title: 'Edit your review', review, spot});
    } catch (e) {
      renderError(res, e);
    }
  })
  .post(requireAuthentication, async (req, res) => {
    try {
      const review = await reviewData.updateReview(req.params.id, req.session.user._id, req.body.text, ratingsFromBody(req.body));
      res.redirect(`/spots/${review.spotId}#reviews`);
    } catch (e) {
      renderError(res, e, 'Could not update review');
    }
  });

router.post('/:id/delete', requireAuthentication, async (req, res) => {
  try {
    const result = await reviewData.deleteReview(req.params.id, req.session.user._id, req.session.user.role === 'admin');
    res.redirect(`/spots/${result.spotId}#reviews`);
  } catch (e) {
    renderError(res, e, 'Could not delete review');
  }
});

export default router;
