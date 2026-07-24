const express = require("express");
const app = express();
const path = require("path");
const fs = require("fs");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const allProducts = require('./data/products');
const { requireAuth, attachUser } = require('./middleware/auth');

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

// Load favorites from file or create empty array
let favorites = [];
const FAVORITES_FILE = path.join(__dirname, 'favorites.json');

// Load existing favorites
try {
  favorites = JSON.parse(fs.readFileSync(FAVORITES_FILE, 'utf8'));
} catch (err) {
  favorites = [];
}

// Helper functions
function findProduct(productId) {
  return favorites.find(item => item.productId === productId);
}

function saveFavorites() {
  fs.writeFileSync(FAVORITES_FILE, JSON.stringify(favorites), 'utf8');
}

// Add endpoint to check favorite status
app.get('/check-favorite/:productId', (req, res) => {
  const productId = req.params.productId;
  const isFavorite = !!findProduct(productId);
  res.json({ isFavorite });
});

// ---------- Auth routes ----------

app.get('/signup', (req, res) => {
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

  const passwordHash = await bcrypt.hash(password, 10);
  const newUser = {
    id: Date.now().toString(),
    name,
    email,
    passwordHash
  };

  users.push(newUser);
  saveUsers();

  // Log them in immediately after signup
  req.session.user = { id: newUser.id, name: newUser.name, email: newUser.email };
  res.redirect('/profile');
});

app.get('/login', (req, res) => {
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
  res.redirect('/profile');
});

app.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/login');
  });
});

// Rest of your routes remain the same
app.get('/', (req, res) => {
  res.render("home");
});

app.get('/favourites', (req, res) => {
  res.render("favourites", { favorites });
});


//route for the profile page
app.get('/profile', requireAuth, (req, res) => {
  const sessionUser = req.session.user;
  const productsCount = allProducts.filter(p => p.userId === sessionUser.id).length;
  const purchasesCount = allProducts.filter(p => p.purchaseBy === sessionUser.id).length;

  res.render("profile", {
    user: {
      name: sessionUser.name,
      email: sessionUser.email,
      address: "Not set yet",
      phone: "Not set yet",
      otherInfo: "",
      productsCount,
      purchasesCount
    }
  });
});

app.post('/toggle-favorite', (req, res) => {
  const product = req.body;
  const existing = findProduct(product.productId);

  if (existing) {
    favorites = favorites.filter(item => item.productId !== product.productId);
    res.json({ message: 'Removed from favorites', isFavorite: false });
  } else {
    favorites.push(product);
    res.json({ message: 'Added to favorites', isFavorite: true });
  }
  
  saveFavorites(); // Save to file after modification
});

//route for products
app.get('/my_products', requireAuth, (req, res) => {
  const currentUserId = req.session.user.id;
  const userProducts = allProducts.filter(p => p.userId === currentUserId);
  res.render('my_products', { products: userProducts });
});

//to add new products
app.post('/add-product', requireAuth, (req, res) => {
  const { title, price, description } = req.body;
  allProducts.push({
    id: Date.now().toString(),
    title,
    price,
    description,
    userId: req.session.user.id,
  });
  res.redirect('/my_products'); // or /profile
});

//to render my purchases
app.get('/my_purchases', requireAuth, (req, res) => {
  const currentUserId = req.session.user.id;
  const purchasedProducts = allProducts.filter(p => p.purchaseBy === currentUserId);
  res.render('my_purchases', { products: purchasedProducts });
});



app.listen(3000);