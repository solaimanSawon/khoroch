'use strict';

const fs = require('fs');
const path = require('path');
const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'khoroch-dev-secret-change-in-production';
const DATA_FILE = process.env.DATA_FILE || (process.env.VERCEL ? '/tmp/data.json' : path.join(__dirname, 'data.json'));

const CATEGORIES = {
  expense: ['Food', 'Rent', 'Transport', 'Shopping', 'Bills', 'Health', 'Education', 'Entertainment', 'Other'],
  income: ['Salary', 'Freelance', 'Business', 'Gift', 'Other'],
};
const METHODS = ['Cash', 'bKash', 'Nagad', 'Card'];

function isoDaysAgo(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

function seedData() {
  const demoId = 1;
  // [daysAgo, type, category, amount, note, method]
  const rows = [
    [88, 'income', 'Salary', 65000, 'Monthly salary', 'Card'],
    [86, 'expense', 'Rent', 18000, 'House rent', 'bKash'],
    [84, 'expense', 'Food', 4200, 'Monthly groceries', 'Cash'],
    [82, 'expense', 'Bills', 2850, 'Electricity and internet', 'bKash'],
    [80, 'expense', 'Transport', 1400, 'Bus and rickshaw', 'Cash'],
    [78, 'expense', 'Shopping', 3600, 'Clothes', 'Card'],
    [75, 'expense', 'Food', 1150, 'Restaurant with family', 'Cash'],
    [72, 'expense', 'Health', 1800, 'Medicine', 'Cash'],
    [70, 'income', 'Freelance', 12000, 'Landing page project', 'bKash'],
    [68, 'expense', 'Education', 2500, 'Online course', 'Card'],
    [65, 'expense', 'Transport', 950, 'Ride sharing', 'bKash'],
    [62, 'expense', 'Food', 3900, 'Groceries', 'Cash'],
    [58, 'income', 'Salary', 65000, 'Monthly salary', 'Card'],
    [56, 'expense', 'Rent', 18000, 'House rent', 'bKash'],
    [54, 'expense', 'Bills', 3100, 'Electricity, gas and internet', 'bKash'],
    [52, 'expense', 'Food', 4450, 'Monthly groceries', 'Cash'],
    [50, 'expense', 'Shopping', 5200, 'Shoes and bag', 'Card'],
    [47, 'expense', 'Transport', 1600, 'Office transport', 'Cash'],
    [45, 'expense', 'Entertainment', 900, 'Movie tickets', 'bKash'],
    [43, 'expense', 'Food', 1320, 'Dinner outside', 'Cash'],
    [40, 'income', 'Freelance', 8500, 'Logo design', 'Nagad'],
    [38, 'expense', 'Health', 2600, 'Doctor visit', 'Cash'],
    [35, 'expense', 'Education', 1500, 'Books', 'Cash'],
    [33, 'expense', 'Food', 3650, 'Groceries', 'Cash'],
    [30, 'expense', 'Bills', 1200, 'Mobile recharge and internet', 'bKash'],
    [28, 'income', 'Salary', 68000, 'Monthly salary with increment', 'Card'],
    [26, 'expense', 'Rent', 18000, 'House rent', 'bKash'],
    [24, 'expense', 'Food', 4800, 'Monthly groceries', 'Cash'],
    [22, 'expense', 'Transport', 1750, 'Office transport', 'Cash'],
    [20, 'expense', 'Shopping', 2900, 'Winter clothes', 'Card'],
    [18, 'expense', 'Bills', 2950, 'Electricity and internet', 'bKash'],
    [16, 'expense', 'Food', 980, 'Snacks and tea', 'Cash'],
    [14, 'income', 'Freelance', 15000, 'Website project', 'bKash'],
    [12, 'expense', 'Health', 1400, 'Medicine', 'Cash'],
    [10, 'expense', 'Education', 3200, 'Course subscription', 'Card'],
    [8, 'expense', 'Food', 2100, 'Groceries', 'Cash'],
    [6, 'expense', 'Transport', 850, 'Ride sharing', 'bKash'],
    [4, 'expense', 'Entertainment', 650, 'Streaming subscription', 'Card'],
    [2, 'expense', 'Food', 760, 'Lunch with colleagues', 'Cash'],
    [1, 'expense', 'Shopping', 1250, 'Household items', 'Nagad'],
    [0, 'expense', 'Transport', 320, 'Rickshaw and bus', 'Cash'],
  ];
  return {
    nextUserId: 2,
    nextTxId: rows.length + 1,
    users: [{
      id: demoId,
      name: 'Demo User',
      email: 'demo@khoroch.app',
      passwordHash: bcrypt.hashSync('Demo@123', 10),
      createdAt: new Date().toISOString(),
    }],
    transactions: rows.map((r, i) => ({
      id: i + 1,
      userId: demoId,
      date: isoDaysAgo(r[0]),
      type: r[1],
      category: r[2],
      amount: r[3],
      note: r[4],
      method: r[5],
    })),
    budgets: [
      { userId: demoId, category: 'Food', limit: 12000 },
      { userId: demoId, category: 'Transport', limit: 4000 },
      { userId: demoId, category: 'Shopping', limit: 6000 },
      { userId: demoId, category: 'Bills', limit: 5000 },
      { userId: demoId, category: 'Entertainment', limit: 2000 },
    ],
  };
}

function loadData() {
  if (!fs.existsSync(DATA_FILE)) {
    const data = seedData();
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
    return data;
  }
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}

let db = loadData();
function save() {
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2));
}

app.use(express.json());

function publicUser(u) {
  return { id: u.id, name: u.name, email: u.email };
}
function sign(user) {
  return jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '30d' });
}
function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = db.users.find((u) => u.id === payload.id);
    if (!req.user) return res.status(401).json({ error: 'User not found' });
    next();
  } catch {
    return res.status(401).json({ error: 'Please log in again' });
  }
}

app.get('/health', (req, res) => res.json({ ok: true, service: 'khoroch' }));

app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password are required' });
  if (String(password).length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
  const cleanEmail = String(email).trim().toLowerCase();
  if (db.users.some((u) => u.email === cleanEmail)) return res.status(409).json({ error: 'This email is already registered' });
  const user = {
    id: db.nextUserId++,
    name: String(name).trim(),
    email: cleanEmail,
    passwordHash: bcrypt.hashSync(String(password), 10),
    createdAt: new Date().toISOString(),
  };
  db.users.push(user);
  save();
  res.status(201).json({ token: sign(user), user: publicUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const user = db.users.find((u) => u.email === String(email || '').trim().toLowerCase());
  if (!user || !bcrypt.compareSync(String(password || ''), user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  res.json({ token: sign(user), user: publicUser(user) });
});

app.get('/api/auth/me', auth, (req, res) => res.json({ user: publicUser(req.user) }));

function validateTx(body) {
  const type = body.type === 'income' ? 'income' : 'expense';
  const amount = Math.round(Number(body.amount));
  if (!amount || amount <= 0) return { error: 'Amount must be a positive number' };
  const category = CATEGORIES[type].includes(body.category) ? body.category : 'Other';
  const method = METHODS.includes(body.method) ? body.method : 'Cash';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(body.date || '') ? body.date : new Date().toISOString().slice(0, 10);
  return { type, amount, category, method, date, note: String(body.note || '').trim().slice(0, 160) };
}

app.get('/api/transactions', auth, (req, res) => {
  const rows = db.transactions
    .filter((t) => t.userId === req.user.id)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  res.json({ transactions: rows, categories: CATEGORIES, methods: METHODS });
});

app.post('/api/transactions', auth, (req, res) => {
  const v = validateTx(req.body || {});
  if (v.error) return res.status(400).json({ error: v.error });
  const tx = { id: db.nextTxId++, userId: req.user.id, ...v };
  db.transactions.push(tx);
  save();
  res.status(201).json({ transaction: tx });
});

app.put('/api/transactions/:id', auth, (req, res) => {
  const tx = db.transactions.find((t) => t.id === Number(req.params.id) && t.userId === req.user.id);
  if (!tx) return res.status(404).json({ error: 'Transaction not found' });
  const v = validateTx(req.body || {});
  if (v.error) return res.status(400).json({ error: v.error });
  Object.assign(tx, v);
  save();
  res.json({ transaction: tx });
});

app.delete('/api/transactions/:id', auth, (req, res) => {
  const before = db.transactions.length;
  db.transactions = db.transactions.filter(
    (t) => !(t.id === Number(req.params.id) && t.userId === req.user.id)
  );
  if (db.transactions.length === before) return res.status(404).json({ error: 'Transaction not found' });
  save();
  res.json({ ok: true });
});

app.get('/api/budgets', auth, (req, res) => {
  res.json({ budgets: db.budgets.filter((b) => b.userId === req.user.id) });
});

app.put('/api/budgets', auth, (req, res) => {
  const { category, limit } = req.body || {};
  if (!CATEGORIES.expense.includes(category)) return res.status(400).json({ error: 'Unknown category' });
  const value = Math.max(0, Math.round(Number(limit) || 0));
  db.budgets = db.budgets.filter((b) => !(b.userId === req.user.id && b.category === category));
  if (value > 0) db.budgets.push({ userId: req.user.id, category, limit: value });
  save();
  res.json({ budgets: db.budgets.filter((b) => b.userId === req.user.id) });
});

app.get('/api/export.csv', auth, (req, res) => {
  const rows = db.transactions
    .filter((t) => t.userId === req.user.id)
    .sort((a, b) => a.date.localeCompare(b.date));
  const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = ['Date,Type,Category,Amount (BDT),Payment Method,Note']
    .concat(rows.map((t) => [t.date, t.type, t.category, t.amount, t.method, esc(t.note)].join(',')))
    .join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="khoroch-transactions.csv"');
  res.send(csv);
});

const dist = path.join(__dirname, '..', 'dist');
app.use(express.static(dist));
app.use((req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not found' });
  res.sendFile(path.join(dist, 'index.html'));
});

if (require.main === module) {
  app.listen(PORT, () => console.log(`Khoroch running at http://localhost:${PORT}`));
}

module.exports = app;
