// Extra features: temporary notices, content reports, admin moderation, crowd trends page.
import {Router} from 'express';
import {noticeData, reportData, spotData, reviewData, commentData, checkInData, userData} from '../data/index.js';
import {requireAuthentication, requireAdmin} from '../middleware.js';
import {renderError, statusFor, messageFor} from './routeHelpers.js';
import {NOTICE_TYPES, REPORT_REASONS} from '../helpers.js';

const router = Router();

// ---------- crowd trends (core feature 10) ----------
router.get('/spots/:id/trends', async (req, res) => {
  try {
    const spot = await spotData.getSpotById(req.params.id);
    const trends = await checkInData.getTrends(spot._id);
    res.render('spots/trends', {title: `Crowd trends - ${spot.name}`, spot, trends});
  } catch (e) {
    renderError(res, e);
  }
});

// ---------- temporary notices ----------
router
  .route('/spots/:id/notices/new')
  .get(requireAuthentication, async (req, res) => {
    try {
      const spot = await spotData.getSpotById(req.params.id);
      res.render('notices/form', {title: 'Post a temporary notice', spot, noticeTypes: NOTICE_TYPES});
    } catch (e) {
      renderError(res, e);
    }
  })
  .post(requireAuthentication, async (req, res) => {
    try {
      await noticeData.createNotice(req.params.id, req.session.user._id, req.body.type, req.body.text, req.body.endsAt);
      res.redirect(`/spots/${req.params.id}#notices`);
    } catch (e) {
      try {
        const spot = await spotData.getSpotById(req.params.id);
        res.status(statusFor(e)).render('notices/form', {
          title: 'Post a temporary notice',
          spot,
          noticeTypes: NOTICE_TYPES,
          error: messageFor(e),
          form: req.body
        });
      } catch (inner) {
        renderError(res, inner);
      }
    }
  });

router.post('/notices/:id/delete', requireAuthentication, async (req, res) => {
  try {
    const result = await noticeData.deleteNotice(req.params.id, req.session.user._id, req.session.user.role === 'admin');
    res.redirect(`/spots/${result.spotId}#notices`);
  } catch (e) {
    renderError(res, e);
  }
});

// ---------- content reports ----------
// GET /report?type=spot|review|comment&id=...
router
  .route('/report')
  .get(requireAuthentication, (req, res) => {
    res.render('reports/form', {
      title: 'Report content',
      targetType: req.query.type || '',
      targetId: req.query.id || '',
      reasons: REPORT_REASONS
    });
  })
  .post(requireAuthentication, async (req, res) => {
    try {
      const report = await reportData.createReport(
        req.body.targetType,
        req.body.targetId,
        req.session.user._id,
        req.body.reason,
        req.body.details
      );
      res.render('reports/submitted', {title: 'Report submitted', spotId: report.spotId});
    } catch (e) {
      res.status(statusFor(e)).render('reports/form', {
        title: 'Report content',
        targetType: req.body.targetType,
        targetId: req.body.targetId,
        reasons: REPORT_REASONS,
        error: messageFor(e),
        form: req.body
      });
    }
  });

// ---------- admin moderation ----------
router.get('/admin/reports', requireAuthentication, requireAdmin, async (req, res) => {
  try {
    const [open, resolved] = await Promise.all([reportData.getOpenReports(), reportData.getResolvedReports()]);
    const reporters = await userData.getUserMap([...open, ...resolved].map((r) => r.reporterId));
    for (const r of [...open, ...resolved]) r.reporter = reporters[r.reporterId] || {displayName: 'Unknown'};
    res.render('admin/reports', {title: 'Moderation', open, resolved, hasOpen: open.length > 0, hasResolved: resolved.length > 0});
  } catch (e) {
    renderError(res, e);
  }
});

router.post('/admin/reports/:id/dismiss', requireAuthentication, requireAdmin, async (req, res) => {
  try {
    await reportData.resolveReport(req.params.id, req.session.user._id, 'dismissed');
    res.redirect('/admin/reports');
  } catch (e) {
    renderError(res, e);
  }
});

// Removes the reported content, then marks the report as removed.
router.post('/admin/reports/:id/remove', requireAuthentication, requireAdmin, async (req, res) => {
  try {
    const report = await reportData.getReportById(req.params.id);
    const adminId = req.session.user._id;
    if (report.targetType === 'spot') await spotData.deleteSpot(report.targetId, adminId, true);
    else if (report.targetType === 'review') await reviewData.deleteReview(report.targetId, adminId, true);
    else await commentData.deleteComment(report.targetId, adminId, true);
    // deleting a spot also deletes its reports; only mark if the report still exists
    try {
      await reportData.resolveReport(report._id, adminId, 'removed');
    } catch (ignored) {
      /* report was removed with the spot */
    }
    res.redirect('/admin/reports');
  } catch (e) {
    renderError(res, e);
  }
});

export default router;
