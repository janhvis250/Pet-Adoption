// server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { Low, JSONFile } = require('lowdb');
const { nanoid } = require('nanoid');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'devsecret';

const file = path.join(__dirname, 'db.json');
const adapter = new JSONFile(file);
const db = new Low(adapter);

async function initDB() {
  await db.read();
  db.data = db.data || { users: [], pets: [], adoptions: [], donations: [] };
  await db.write();
}
initDB();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// serve frontend static
app.use('/', express.static(path.join(__dirname, 'Frontend')));

// helper: create token
function createToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
}

// AUTH
app.post('/api/auth/signup', async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ message: 'Missing fields' });

  await db.read();
  const exists = db.data.users.find(u => u.email === email.toLowerCase());
  if (exists) return res.status(409).json({ message: 'User already exists' });

  const hash = await bcrypt.hash(password, 10);
  const user = { id: nanoid(), name, email: email.toLowerCase(), password: hash, createdAt: Date.now() };
  db.data.users.push(user);
  await db.write();

  const token = createToken({ id: user.id, email: user.email });
  res.json({ message: 'Signup success', token, user: { id: user.id, name: user.name, email: user.email } });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ message: 'Missing fields' });

  await db.read();
  const user = db.data.users.find(u => u.email === email.toLowerCase());
  if (!user) return res.status(401).json({ message: 'Invalid credentials' });

  const ok = await bcrypt.compare(password, user.password);
  if (!ok) return res.status(401).json({ message: 'Invalid credentials' });

  const token = createToken({ id: user.id, email: user.email });
  res.json({ message: 'Login success', token, user: { id: user.id, name: user.name, email: user.email } });
});

// auth middleware
function authMiddleware(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth) return res.status(401).json({ message: 'No token' });
  const token = auth.split(' ')[1];
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid token' });
  }
}

// PETS
app.get('/api/pets', async (req, res) => {
  await db.read();
  res.json(db.data.pets || []);
});

app.get('/api/pets/:id', async (req, res) => {
  await db.read();
  const pet = db.data.pets.find(p => p.id === req.params.id);
  if (!pet) return res.status(404).json({ message: 'Pet not found' });
  res.json(pet);
});

// ADOPT
app.post('/api/adopt', async (req, res) => {
  const { petId, fullname, email, phone, reason, userId } = req.body || {};
  if (!petId || !fullname || !email || !phone) return res.status(400).json({ message: 'Missing fields' });

  await db.read();
  const pet = db.data.pets.find(p => p.id === petId);
  if (!pet) return res.status(404).json({ message: 'Pet not found' });

  const adoption = { id: nanoid(), petId, fullname, email, phone, reason: reason||'', userId: userId||null, createdAt: Date.now(), status: 'pending' };
  db.data.adoptions.push(adoption);
  await db.write();

  res.json({ message: 'Application submitted', adoption });
});

// DONATE
app.post('/api/donate', async (req, res) => {
  const { name, amount, txnRef } = req.body || {};
  if (!name || !amount) return res.status(400).json({ message: 'Missing fields' });

  await db.read();
  const donation = { id: nanoid(), name, amount, txnRef: txnRef||null, createdAt: Date.now() };
  db.data.donations.push(donation);
  await db.write();

  res.json({ message: 'Thank you for your donation', donation });
});

// admin: adoptions (protected)
app.get('/api/adoptions', authMiddleware, async (req, res) => {
  await db.read();
  res.json(db.data.adoptions || []);
});

// fallback to frontend file (single page usage)
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(__dirname, 'Frontend', 'online.html'));
});

app.listen(PORT, () => {
  console.log('Server running on port', PORT);
});
