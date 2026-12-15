// Study spaces: directory, details, submit, edit, delete, trends.
import {Router} from 'express';
import {spotData, noticeData} from '../data/index.js';
import {requireAuthentication} from '../middleware.js';
import {statusFor, messageFor, renderError, spotFieldsFromBody, spotFormFromFields, markFavorites} from './routeHelpers.js';
import {STUDY_TYPES, NOISE_LEVELS, OUTLET_OPTIONS, SORT_OPTIONS, NOTICE_TYPES} from '../helpers.js';

const router = Router();

const formOptions = () => ({
  studyTypeOptions: STUDY_TYPES,
  noiseOptions: NOISE_LEVELS,
  outletOptions: OUTLET_OPTIONS,
  sortOptions: SORT_OPTIONS
});

// Directory with search / filters / sorting (all from the query string)
router.get('/', async (req, res) => {
  const filters = {
    q: req.query.q || '',
    studyType: req.query.studyType || '',
    noiseLevel: req.query.noiseLevel || '',
    outlets: req.query.outlets || '',
    accessible: req.query.accessible === 'true',
    wifi: req.query.wifi === 'true',
    whiteboard: req.query.whiteboard === 'true',
    sort: req.query.sort || 'name'
  };
  try {
    const spots = await markFavorites(req, await spotData.searchSpots(filters));
    res.render('spots/directory', {
      title: 'Study Spaces',
      spots,
      filters,
      hasSpots: spots.length > 0,
      ...formOptions()
    });
  } catch (e) {
    res.status(statusFor(e)).render('spots/directory', {
      title: 'Study Spaces',
      spots: [],
      filters,
      error: messageFor(e),
      ...formOptions()
    });
  }
});

router
  .route('/new')
  .get(requireAuthentication, (req, res) => {
    res.render('spots/form', {title: 'Submit a study space', form: {studyTypes: []}, ...formOptions()});
  })
  .post(requireAuthentication, async (req, res) => {
    const fields = spotFieldsFromBody(req.body);
    const confirm = req.body.confirmNotDuplicate === 'on';
    try {
      const spot = await spotData.createSpot(req.session.user._id, fields, confirm);
      res.redirect(`/spots/${spot._id}`);
    } catch (e) {
      res.status(statusFor(e)).render('spots/form', {
        title: 'Submit a study space',
        error: messageFor(e),
        duplicate: e.duplicate || null,
        form: spotFormFromFields(fields),
        ...formOptions()
      });
    }
  });

router.get('/:id', async (req, res) => {
  try {
    const viewerId = req.session.user ? req.session.user._id : null;
    const details = await spotData.getSpotDetails(req.params.id, viewerId, req.query.reviewSort);
    const reviewSort = details.reviewSort;
    const isAdmin = !!(req.session.user && req.session.user.role === 'admin');
    const canManage = !!(req.session.user && (details.spot.createdBy === viewerId || isAdmin));
    res.render('spots/detail', {
      title: details.spot.name,
      ...details,
      canManage,
      hasReviews: details.reviews.length > 0,
      reviewSort,
      reviewSortOptions: [
        {value: 'newest', label: 'Newest'},
        {value: 'highest', label: 'Highest rated'},
        {value: 'lowest', label: 'Lowest rated'},
        {value: 'helpful', label: 'Most helpful'}
      ],
      hasThreads: details.threads.length > 0,
      hasHistory: details.crowdHistory.length > 0,
      noticeTypes: NOTICE_TYPES,
      expiredNotices: viewerId ? await noticeData.getExpiredNoticesByAuthor(details.spot._id, viewerId) : [],
      hasNotices: details.activeNotices.length > 0,
      viewerId
    });
  } catch (e) {
    renderError(res, e, 'Study space');
  }
});

router
  .route('/:id/edit')
  .get(requireAuthentication, async (req, res) => {
    try {
      const spot = await spotData.getSpotById(req.params.id);
      const isAdmin = req.session.user.role === 'admin';
      if (spot.createdBy !== req.session.user._id && !isAdmin) {
        return res.status(403).render('error', {
          title: 'Permission Denied',
          status: 403,
          error: 'Only the contributor who submitted this space can edit it.'
        });
      }
      res.render('spots/form', {
        title: `Edit ${spot.name}`,
        editing: true,
        spotId: spot._id,
        form: {...spot, ...spot.amenities},
        ...formOptions()
      });
    } catch (e) {
      renderError(res, e);
    }
  })
  .post(requireAuthentication, async (req, res) => {
    const fields = spotFieldsFromBody(req.body);
    const confirm = req.body.confirmNotDuplicate === 'on';
    try {
      const spot = await spotData.updateSpot(
        req.params.id,
        req.session.user._id,
        fields,
        req.session.user.role === 'admin',
        confirm
      );
      res.redirect(`/spots/${spot._id}`);
    } catch (e) {
      if (statusFor(e) === 404 || statusFor(e) === 403) return renderError(res, e);
      res.status(statusFor(e)).render('spots/form', {
        title: 'Edit study space',
        editing: true,
        spotId: req.params.id,
        error: messageFor(e),
        duplicate: e.duplicate || null,
        form: spotFormFromFields(fields),
        ...formOptions()
      });
    }
  });

router.post('/:id/delete', requireAuthentication, async (req, res) => {
  try {
    const result = await spotData.deleteSpot(req.params.id, req.session.user._id, req.session.user.role === 'admin');
    res.render('spots/deleted', {title: 'Study space removed', name: result.name});
  } catch (e) {
    renderError(res, e);
  }
});

export default router;
