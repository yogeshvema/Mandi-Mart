// Blocks access to a route if no user is logged in.
// Usage: app.get('/my_products', requireAuth, (req, res) => { ... })
function requireAuth(req, res, next) {
  if (req.session && req.session.user) {
    return next();
  }
  return res.redirect('/login');
}

// Same as requireAuth but returns 401 JSON instead of redirecting.
// Use for fetch/AJAX endpoints that shouldn't redirect on failure.
function requireAuthAPI(req, res, next) {
  if (req.session && req.session.user) {
    return next();
  }
  return res.status(401).json({ error: 'Login required.' });
}

// Makes `currentUser` available in every EJS view (e.g. for showing
// "Login" vs "Logout" in the nav bar) without passing it manually
// in every single route.
function attachUser(req, res, next) {
  res.locals.currentUser = (req.session && req.session.user) || null;
  next();
}

module.exports = { requireAuth, requireAuthAPI, attachUser };