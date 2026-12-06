// Reusable middleware (same style as Lab 10).

export const requestLogger = (req, res, next) => {
  const who = req.session.user
    ? `Authenticated ${req.session.user.role} (${req.session.user.username})`
    : 'Non-Authenticated';
  console.log(`[${new Date().toUTCString()}]: ${req.method} ${req.path} (${who})`);
  next();
};

// Makes the logged-in user available to every Handlebars view as {{user}}.
export const exposeUserToViews = (req, res, next) => {
  res.locals.user = req.session.user || null;
  res.locals.isAdmin = !!(req.session.user && req.session.user.role === 'admin');
  next();
};

// /login and /register: already logged in -> go to account page.
export const redirectIfAuthenticated = (req, res, next) => {
  if (req.session.user) return res.redirect('/account');
  next();
};

// Pages that need a logged-in user. Remembers where the user wanted to go.
export const requireAuthentication = (req, res, next) => {
  if (!req.session.user) {
    req.session.returnTo = req.originalUrl;
    return res.redirect('/login');
  }
  next();
};

// AJAX endpoints that need a logged-in user: answer JSON instead of redirecting.
export const requireAuthenticationJson = (req, res, next) => {
  if (!req.session.user) {
    return res.status(401).json({error: 'You must be logged in to do that'});
  }
  next();
};

// Runs after requireAuthentication.
export const requireAdmin = (req, res, next) => {
  if (req.session.user.role !== 'admin') {
    return res.status(403).render('error', {
      title: 'Permission Denied',
      status: 403,
      error: 'You do not have permission to view this page.'
    });
  }
  next();
};
