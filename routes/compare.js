// Side-by-side comparison of two or three study spaces: GET /compare?a=ID&b=ID&c=ID
import {Router} from 'express';
import {spotData} from '../data/index.js';
import {statusFor, messageFor} from './routeHelpers.js';
import {ValidationError} from '../helpers.js';

const router = Router();

const OUTLET_SCORE = {none: 0, limited: 1, many: 2};
const CROWD_SCORE = {low: 1, moderate: 2, busy: 3};
const yes = (v) => (v === true ? 1 : v === false ? 0 : null);

// Each rule returns a score where higher is better, or null when unknown
const SCORES = {
  outletAvailability: (s) => OUTLET_SCORE[s.amenities.outletAvailability] ?? null,
  wifi: (s) => yes(s.amenities.wifi),
  accessible: (s) => yes(s.amenities.wheelchairAccessible),
  whiteboard: (s) => yes(s.amenities.whiteboard),
  overall: (s) => s.ratings.overall,
  quietness: (s) => s.ratings.quietness,
  seating: (s) => s.ratings.seating,
  outlets: (s) => s.ratings.outlets,
  crowd: (s) => (s.crowdStatus ? -CROWD_SCORE[s.crowdStatus.crowdLevel] : null),
  notices: (s) => -(s.activeNoticeCount || 0)
};

// Flags the winner(s) of each row. Needs two known values that differ.
const markBest = (spots) => {
  for (const s of spots) s.best = {};
  for (const [key, score] of Object.entries(SCORES)) {
    const known = spots.map(score).filter((v) => v !== null && v !== undefined);
    if (known.length < 2 || new Set(known).size < 2) continue;
    const top = Math.max(...known);
    for (const s of spots) s.best[key] = score(s) === top;
  }
};

router.get('/', async (req, res) => {
  const pick = (v) => (typeof v === 'string' ? v.trim() : '');
  const a = pick(req.query.a);
  const b = pick(req.query.b);
  const c = pick(req.query.c);
  let options = [];
  try {
    const allSpots = await spotData.getAllSpots();
    options = allSpots.map((s) => ({_id: s._id, name: s.name, building: s.building}));

    if (!a && !b && !c) {
      return res.render('compare', {title: 'Compare study spaces', options, a, b, c});
    }
    const ids = [a, b, c].filter(Boolean);
    if (ids.length < 2) throw new ValidationError('Please choose at least two study spaces to compare');
    if (new Set(ids).size !== ids.length) throw new ValidationError('Please choose different study spaces');

    const found = await spotData.getSpotsByIds(ids);
    if (found.length !== ids.length) throw new ValidationError('One of the selected study spaces no longer exists');
    const spots = ids.map((id) => found.find((s) => s._id === id));
    markBest(spots);

    res.render('compare', {title: 'Compare study spaces', options, a, b, c, spots, comparing: true});
  } catch (e) {
    res.status(statusFor(e)).render('compare', {
      title: 'Compare study spaces',
      options,
      a,
      b,
      c,
      error: messageFor(e)
    });
  }
});

export default router;