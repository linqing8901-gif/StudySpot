// Register / login / logout
import {Router} from 'express';
import {userData} from '../data/index.js';
import {redirectIfAuthenticated, requireAuthentication} from '../middleware.js';
import {statusFor, messageFor} from './routeHelpers.js';

const router = Router();

router
  .route('/register')
  .get(redirectIfAuthenticated, (req, res) => {
    res.render('register', {title: 'Create an account'});
  })
  .post(redirectIfAuthenticated, async (req, res) => {
    const {firstName, lastName, username, email, password, confirmPassword} = req.body;
    const form = {firstName, lastName, username, email};
    try {
      if (password !== confirmPassword) {
        return res.status(400).render('register', {title: 'Create an account', error: 'Passwords do not match', form});
      }
      await userData.createUser(firstName, lastName, username, email, password);
      return res.redirect('/login?registered=1');
    } catch (e) {
      return res.status(statusFor(e)).render('register', {title: 'Create an account', error: messageFor(e), form});
    }
  });

router
  .route('/login')
  .get(redirectIfAuthenticated, (req, res) => {
    res.render('login', {
      title: 'Log in',
      registered: req.query.registered === '1'
    });
  })
  .post(redirectIfAuthenticated, async (req, res) => {
    const {username, password} = req.body;
    try {
      const user = await userData.authenticateUser(username, password);
      req.session.user = {
        _id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        username: user.username,
        role: user.role
      };
      const returnTo = req.session.returnTo || '/account';
      delete req.session.returnTo;
      return res.redirect(returnTo);
    } catch (e) {
      return res.status(statusFor(e)).render('login', {title: 'Log in', error: messageFor(e), form: {username}});
    }
  });

router.route('/logout').get(requireAuthentication, (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('StudySpotAuth');
    res.locals.user = null;
    res.locals.isAdmin = false;
    res.render('logout', {title: 'Logged out'});
  });
});

export default router;
