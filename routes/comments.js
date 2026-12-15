// Comments and replies. Posting is AJAX (jQuery) so the thread updates without a reload;
// inline edits use a separate AJAX route. the standalone form does still redirect though!
import {Router} from 'express';
import {commentData, userData} from '../data/index.js';
import {requireAuthentication, requireAuthenticationJson} from '../middleware.js';
import {renderError, jsonError} from './routeHelpers.js';
import {formatDateTime} from '../helpers.js';

const router = Router();

// POST /comments/spot/:spotId  (AJAX)  body: {text, parentCommentId?}
router.post('/spot/:spotId', requireAuthenticationJson, async (req, res) => {
  try {
    const comment = await commentData.createComment(
      req.params.spotId,
      req.session.user._id,
      req.body.text,
      req.body.parentCommentId || null
    );
    const authors = await userData.getUserMap([comment.userId]);
    res.json({
      comment: {
        ...comment,
        author: authors[comment.userId],
        createdAtLabel: formatDateTime(comment.createdAt)
      }
    });
  } catch (e) {
    jsonError(res, e);
  }
});

router
  .route('/:id/edit')
  .get(requireAuthentication, async (req, res) => {
    try {
      const comment = await commentData.getCommentById(req.params.id);
      if (comment.userId !== req.session.user._id) {
        return res.status(403).render('error', {title: 'Permission Denied', status: 403, error: 'You can only edit your own comments.'});
      }
      res.render('comments/edit', {title: 'Edit comment', comment});
    } catch (e) {
      renderError(res, e);
    }
  })
  .post(requireAuthentication, async (req, res) => {
    try {
      const comment = await commentData.updateComment(req.params.id, req.session.user._id, req.body.text);
      res.redirect(`/spots/${comment.spotId}#comments`);
    } catch (e) {
      renderError(res, e, 'Could not update comment');
    }
  });

//sending json to its own dedicated url
router.post('/:id/edit/ajax', requireAuthenticationJson, async (req, res) => {
  try {
    const comment = await commentData.updateComment(req.params.id, req.session.user._id, req.body.text);
    res.json({text: comment.text, updatedAtLabel: formatDateTime(comment.updatedAt)});
  } catch (e) {
    jsonError(res, e)
  }
})

router.post('/:id/delete', requireAuthentication, async (req, res) => {
  try {
    const result = await commentData.deleteComment(req.params.id, req.session.user._id, req.session.user.role === 'admin');
    res.redirect(`/spots/${result.spotId}#comments`);
  } catch (e) {
    renderError(res, e, 'Could not delete comment');
  }
});

export default router;
