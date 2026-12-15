import authRoutes from './auth.js';
import spotRoutes from './spots.js';
import reviewRoutes from './reviews.js';
import commentRoutes from './comments.js';
import accountRoutes from './account.js';
import compareRoutes from './compare.js';
import apiRoutes from './api.js';
import extraRoutes from './extras.js';
import {spotData} from '../data/index.js';
import {renderError, markFavorites} from './routeHelpers.js';

const constructorMethod = (app) => {
  // Home page
  app.get('/', async (req, res) => {
    try {
      const recent = await spotData.getRecentlyActiveSpots(6);
      await markFavorites(req, recent);
      res.render('home', {title: 'StudySpot', recent, hasRecent: recent.length > 0});
    } catch (e) {
      renderError(res, e);
    }
  });

  app.use('/', authRoutes); // /register /login /logout
  app.use('/spots', spotRoutes);
  app.use('/reviews', reviewRoutes);
  app.use('/comments', commentRoutes);
  app.use('/account', accountRoutes);
  app.use('/compare', compareRoutes);
  app.use('/api', apiRoutes);
  app.use('/', extraRoutes); // /spots/:id/trends, notices, /report, /admin/reports

  // 404 for everything else
  app.use('*', (req, res) => {
    res.status(404).render('error', {title: 'Not found', status: 404, error: 'That page does not exist. Check the address or browse the directory to find a study space.'});
  });
};

export default constructorMethod;
