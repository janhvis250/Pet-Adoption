// server.js (FULL - replace previous)
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const SECRET = "replace_this_with_any_secret"; // for dev, change later
const app = express();
const PORT = 5000;

function uuidv4() {
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2,10);
}

app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'Frontend')));

const dbPath = path.join(__dirname, 'db.json');

function loadDB() {
  if (!fs.existsSync(dbPath)) {
    fs.writeFileSync(dbPath, JSON.stringify({ pets: [], adoptions: [], donations: [], users: [] }, null, 2));
  }
  return JSON.parse(fs.readFileSync(dbPath, 'utf8'));
}
function saveDB(dat){ fs.writeFileSync(dbPath, JSON.stringify(dat, null, 2)); }

// --- PUBLIC API ---
// GET all pets
app.get('/api/pets', (req, res) => {
  const db = loadDB(); res.json(db.pets);
});
// GET single pet
app.get('/api/pets/:id', (req, res) => {
  const db = loadDB();
  const pet = db.pets.find(p => p.id === req.params.id);
  pet ? res.json(pet) : res.status(404).json({ error: 'Pet not found' });
});

// ADOPT (public)
app.post('/api/adopt', (req, res) => {
  const db = loadDB();
  const record = { id: uuidv4(), ...req.body, timestamp: new Date().toISOString() };
  db.adoptions.push(record);
  saveDB(db);
  res.json({ success: true, record });
});

// DONATE (public)
app.post('/api/donate', (req, res) => {
  const db = loadDB();
  const record = { id: uuidv4(), ...req.body, timestamp: new Date().toISOString() };
  db.donations.push(record);
  saveDB(db);
  res.json({ success: true, record });
});

// SIGNUP
app.post('/api/signup', async (req, res) => {
  const { name, email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
  const db = loadDB();
  const exists = db.users.find(u => u.email === email);
  if (exists) return res.status(400).json({ error: 'User already exists' });
  const hash = await bcrypt.hash(password, 10);
  const user = { id: uuidv4(), name: name || '', email, password: hash, role: 'user' };
  db.users.push(user); saveDB(db);
  const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, SECRET, { expiresIn: '7d' });
  res.json({ success: true, token, user: { id: user.id, email: user.email, name: user.name }});
});

// LOGIN
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  const db = loadDB();
  const user = db.users.find(u => u.email === email);
  if (!user) return res.status(400).json({ error: 'Invalid credentials' });
  const ok = await bcrypt.compare(password, user.password);
  if (!ok) return res.status(400).json({ error: 'Invalid credentials' });
  const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, SECRET, { expiresIn: '7d' });
  res.json({ success: true, token, user: { id: user.id, email: user.email, name: user.name, role: user.role }});
});

// AUTH middleware
function authMiddleware(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth) return res.status(401).json({ error: 'No token' });
  const token = auth.split(' ')[1];
  try {
    const payload = jwt.verify(token, SECRET);
    req.user = payload; next();
  } catch (e) { return res.status(401).json({ error: 'Invalid token' }); }
}

// --- ADMIN ROUTES (protected) ---
// get all adoptions
app.get('/api/admin/adoptions', authMiddleware, (req, res) => {
  const db = loadDB(); res.json(db.adoptions);
});
// get all donations
app.get('/api/admin/donations', authMiddleware, (req, res) => {
  const db = loadDB(); res.json(db.donations);
});
// get users
app.get('/api/admin/users', authMiddleware, (req, res) => {
  const db = loadDB(); res.json(db.users.map(u => ({ id:u.id, name:u.name, email:u.email, role:u.role })));
});

// PET management
app.post('/api/admin/pets', authMiddleware, (req, res) => {
  const db = loadDB();
  const item = { id: uuidv4(), ...req.body };
  db.pets.push(item); saveDB(db);
  res.json({ success: true, pet: item });
});
app.put('/api/admin/pets/:id', authMiddleware, (req, res) => {
  const db = loadDB();
  const idx = db.pets.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Pet not found' });
  db.pets[idx] = { ...db.pets[idx], ...req.body };
  saveDB(db); res.json({ success: true, pet: db.pets[idx] });
});
app.delete('/api/admin/pets/:id', authMiddleware, (req, res) => {
  const db = loadDB();
  db.pets = db.pets.filter(p => p.id !== req.params.id);
  saveDB(db); res.json({ success: true });
});

// start
app.listen(PORT, () => {
  console.log(`🔥 Server running on port ${PORT}`);
});
