// Blocks access to a route if no user is logged in.
// Usage: app.get('/my_products', requireAuth, (req, res) => { ... })
function requireAuth(req, res, next) {
  if (req.session && req.session.user) {
    return next();
  }
  return res.redirect('/login');
}

// Makes `currentUser` available in every EJS view (e.g. for showing
// "Login" vs "Logout" in the nav bar) without passing it manually
// in every single route.
function attachUser(req, res, next) {
  res.locals.currentUser = (req.session && req.session.user) || null;
  next();
}

module.exports = { requireAuth, attachUser };