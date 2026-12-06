// Reviews: create (on a spot), edit, delete. Regular form posts.
import {Router} from 'express';
import {reviewData, spotData} from '../data/index.js';
import {requireAuthentication} from '../middleware.js';
import {renderError, ratingsFromBody} from './routeHelpers.js';

const router = Router();

// POST /reviews/spot/:spotId  -> add a review
router.post('/spot/:spotId', requireAuthentication, async (req, res) => {
  try {
    await reviewData.createReview(req.params.spotId, req.session.user._id, req.body.text, ratingsFromBody(req.body));
    res.redirect(`/spots/${req.params.spotId}#reviews`);
  } catch (e) {
    renderError(res, e, 'Could not add review');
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
