// Side-by-side comparison of exactly two study spaces: GET /compare?a=ID&b=ID
import {Router} from 'express';
import {spotData} from '../data/index.js';
import {statusFor, messageFor} from './routeHelpers.js';
import {ValidationError} from '../helpers.js';

const router = Router();

router.get('/', async (req, res) => {
  const a = (req.query.a || '').trim();
  const b = (req.query.b || '').trim();
  let allSpots = [];
  try {
    allSpots = await spotData.getAllSpots();
    const options = allSpots.map((s) => ({_id: s._id, name: s.name, building: s.building}));

    if (!a && !b) {
      return res.render('compare', {title: 'Compare study spaces', options, a, b});
    }
    if (!a || !b) throw new ValidationError('Please choose two study spaces to compare');
    if (a === b) throw new ValidationError('Please choose two different study spaces');

    const spots = await spotData.getSpotsByIds([a, b]);
    if (spots.length !== 2) throw new ValidationError('One of the selected study spaces no longer exists');
    const left = spots.find((s) => s._id === a);
    const right = spots.find((s) => s._id === b);

    res.render('compare', {title: 'Compare study spaces', options, a, b, left, right, comparing: true});
  } catch (e) {
    res.status(statusFor(e)).render('compare', {
      title: 'Compare study spaces',
      options: allSpots.map((s) => ({_id: s._id, name: s.name, building: s.building})),
      a,
      b,
      error: messageFor(e)
    });
  }
});

export default router;
