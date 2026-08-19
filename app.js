const express = require("express");
const app = express();
const path = require("path");
const fs = require("fs");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const allProducts = require('./data/products');
const { requireAuth, requireAuthAPI, attachUser } = require('./middleware/auth');

app.set("view engine", "ejs");
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: "mandimart-dev-secret", // TODO: move to an env variable before deploying
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 * 24 } // 1 day
}));

app.use(attachUser); // makes `currentUser` available in every view

// Data Loading

// Load users from file or create empty array
let users = [];
const USERS_FILE = path.join(__dirname, 'data', 'users.json');

try {
  users = JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
} catch (err) {
  users = [];
}

function saveUsers() {
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
}

// Load favorites from file — now stored per user: { [userId]: [productIds] }
let favoritesMap = {};
const FAVORITES_FILE = path.join(__dirname, 'data', 'favorites.json');

try {
  const raw = JSON.parse(fs.readFileSync(FAVORITES_FILE, 'utf8'));
  // Support old format (array) by resetting to new format
  if (Array.isArray(raw)) {
    favoritesMap = {};
  } else {
    favoritesMap = raw;
  }
} catch (err) {
  favoritesMap = {};
}

function saveFavorites() {
  fs.writeFileSync(FAVORITES_FILE, JSON.stringify(favoritesMap, null, 2), 'utf8');
}

function getUserFavorites(userId) {
  return favoritesMap[userId] || [];
}

function isUserFavorite(userId, productId) {
  return getUserFavorites(userId).includes(productId);
}

// --------------- Flash message helper ---------------
// Simple flash messages via session
app.use((req, res, next) => {
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  next();
});

function setFlash(req, type, message) {
  req.session.flash = { type, message };
}

// --------------- Auth routes ---------------

app.get('/signup', (req, res) => {
  if (req.session.user) return res.redirect('/profile');
  res.render('signup', { error: null });
});

app.post('/signup', async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.render('signup', { error: 'All fields are required.' });
  }

  const existing = users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (existing) {
    return res.render('signup', { error: 'An account with that email already exists.' });
  }

  if (password.length < 6) {
    return res.render('signup', { error: 'Password must be at least 6 characters.' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const newUser = {
    id: Date.now().toString(),
    name,
    email,
    phone: "",
    address: "",
    passwordHash
  };

  users.push(newUser);
  saveUsers();

  // Log them in immediately after signup
  req.session.user = { id: newUser.id, name: newUser.name, email: newUser.email };
  setFlash(req, 'success', 'Welcome to MandiMart!');
  res.redirect('/profile');
});

app.get('/login', (req, res) => {
  if (req.session.user) return res.redirect('/');
  res.render('login', { error: null });
});

app.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const user = users.find(u => u.email.toLowerCase() === (email || '').toLowerCase());

  if (!user) {
    return res.render('login', { error: 'Invalid email or password.' });
  }

  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) {
    return res.render('login', { error: 'Invalid email or password.' });
  }

  req.session.user = { id: user.id, name: user.name, email: user.email };
  setFlash(req, 'success', `Welcome back, ${user.name}!`);
  res.redirect('/');
});

app.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/login');
  });
});

// --------------- Home ---------------

app.get('/', (req, res) => {
  // Get available products (not purchased), sorted newest first
  const products = allProducts
    .filter(p => p.purchaseBy === "-1")
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  // Get unique categories
  const categories = [...new Set(allProducts.map(p => p.category))].sort();

  // Get user's favorites
  const userFavs = req.session.user ? getUserFavorites(req.session.user.id) : [];

  res.render("home", { products, categories, userFavs });
});

// --------------- Product Detail ---------------

app.get('/product/:id', (req, res) => {
  const product = allProducts.find(p => p.id === req.params.id);
  if (!product) {
    setFlash(req, 'error', 'Product not found.');
    return res.redirect('/');
  }

  // Find the seller
  const seller = users.find(u => u.id === product.userId);
  const sellerName = seller ? seller.name : 'Unknown Seller';

  // Check if current user has favorited this product
  const isFav = req.session.user ? isUserFavorite(req.session.user.id, product.id) : false;

  // Check if current user owns this product
  const isOwner = req.session.user ? req.session.user.id === product.userId : false;

  res.render('product_detail', { product, sellerName, isFav, isOwner });
});

// --------------- Favourites ---------------

app.get('/favourites', requireAuth, (req, res) => {
  const userId = req.session.user.id;
  const favIds = getUserFavorites(userId);
  const favorites = allProducts.filter(p => favIds.includes(p.id));

  res.render("favourites", { favorites });
});

app.get('/check-favorite/:productId', (req, res) => {
  if (!req.session.user) return res.json({ isFavorite: false });
  const isFavorite = isUserFavorite(req.session.user.id, req.params.productId);
  res.json({ isFavorite });
});

app.post('/toggle-favorite', requireAuthAPI, (req, res) => {
  const { productId } = req.body;
  const userId = req.session.user.id;

  if (!favoritesMap[userId]) {
    favoritesMap[userId] = [];
  }

  const idx = favoritesMap[userId].indexOf(productId);
  if (idx > -1) {
    favoritesMap[userId].splice(idx, 1);
    saveFavorites();
    res.json({ message: 'Removed from favourites', isFavorite: false });
  } else {
    favoritesMap[userId].push(productId);
    saveFavorites();
    res.json({ message: 'Added to favourites', isFavorite: true });
  }
});

// --------------- Profile ---------------

app.get('/profile', requireAuth, (req, res) => {
  const sessionUser = req.session.user;
  const fullUser = users.find(u => u.id === sessionUser.id);
  const productsCount = allProducts.filter(p => p.userId === sessionUser.id).length;
  const purchasesCount = allProducts.filter(p => p.purchaseBy === sessionUser.id).length;

  res.render("profile", {
    user: {
      name: fullUser ? fullUser.name : sessionUser.name,
      email: fullUser ? fullUser.email : sessionUser.email,
      address: fullUser ? (fullUser.address || '') : '',
      phone: fullUser ? (fullUser.phone || '') : '',
      productsCount,
      purchasesCount
    }
  });
});

app.post('/update-profile', requireAuth, (req, res) => {
  const { name, phone, address } = req.body;
  const userId = req.session.user.id;
  const user = users.find(u => u.id === userId);

  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }

  if (name && name.trim()) user.name = name.trim();
  if (phone !== undefined) user.phone = phone.trim();
  if (address !== undefined) user.address = address.trim();

  // Update session data too
  req.session.user.name = user.name;
  saveUsers();

  // If JSON request, respond with JSON
  if (req.headers['content-type'] === 'application/json') {
    return res.json({ success: true, message: 'Profile updated.' });
  }

  setFlash(req, 'success', 'Profile updated.');
  res.redirect('/profile');
});

// --------------- My Products ---------------

app.get('/my_products', requireAuth, (req, res) => {
  const currentUserId = req.session.user.id;
  const userProducts = allProducts.filter(p => p.userId === currentUserId);
  res.render('my_products', { products: userProducts });
});

app.post('/add-product', requireAuth, (req, res) => {
  const { title, price, description, category, location } = req.body;

  if (!title || !price) {
    setFlash(req, 'error', 'Title and price are required.');
    return res.redirect('/my_products');
  }

  allProducts.push({
    id: Date.now().toString(),
    title: title.trim(),
    price: parseInt(price),
    description: (description || '').trim(),
    category: (category || 'Other').trim(),
    location: (location || '').trim(),
    image: '/images/products/default.svg',
    userId: req.session.user.id,
    createdAt: new Date(),
    purchaseBy: "-1"
  });

  setFlash(req, 'success', 'Product listed!');
  res.redirect('/my_products');
});

app.post('/delete-product/:id', requireAuth, (req, res) => {
  const productId = req.params.id;
  const userId = req.session.user.id;
  const idx = allProducts.findIndex(p => p.id === productId && p.userId === userId);

  if (idx === -1) {
    return res.status(404).json({ error: 'Product not found or not yours.' });
  }

  allProducts.splice(idx, 1);
  res.json({ success: true, message: 'Product deleted.' });
});

// --------------- Buy ---------------

app.post('/buy/:id', requireAuth, (req, res) => {
  const productId = req.params.id;
  const userId = req.session.user.id;
  const product = allProducts.find(p => p.id === productId);

  if (!product) {
    return res.status(404).json({ error: 'Product not found.' });
  }

  if (product.purchaseBy !== "-1") {
    return res.status(400).json({ error: 'Product already sold.' });
  }

  if (product.userId === userId) {
    return res.status(400).json({ error: 'You cannot buy your own product.' });
  }

  product.purchaseBy = userId;
  res.json({ success: true, message: 'Purchase successful!' });
});

// --------------- My Purchases ---------------

app.get('/my_purchases', requireAuth, (req, res) => {
  const currentUserId = req.session.user.id;
  const purchasedProducts = allProducts.filter(p => p.purchaseBy === currentUserId);
  res.render('my_purchases', { products: purchasedProducts });
});

// --------------- Search API ---------------

app.get('/api/search', (req, res) => {
  const query = (req.query.q || '').toLowerCase().trim();
  if (!query) return res.json({ products: [] });

  const results = allProducts
    .filter(p => p.purchaseBy === "-1")
    .filter(p =>
      p.title.toLowerCase().includes(query) ||
      p.description.toLowerCase().includes(query) ||
      p.category.toLowerCase().includes(query) ||
      p.location.toLowerCase().includes(query)
    );

  res.json({ products: results });
});

// --------------- Start Server ---------------

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`MandiMart running at http://localhost:${PORT}`);
});