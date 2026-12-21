'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const PORT = 3471;
const BASE = `http://localhost:${PORT}`;
const dataFile = path.join(os.tmpdir(), `khoroch-test-${Date.now()}.json`);
let passed = 0;
let failed = 0;

function check(name, ok) {
  if (ok) { passed += 1; console.log(`PASS  ${name}`); }
  else { failed += 1; console.log(`FAIL  ${name}`); }
}

async function call(method, url, body, token) {
  const res = await fetch(BASE + url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = {};
  try { data = JSON.parse(text); } catch { data = { text }; }
  return { status: res.status, data, text };
}

async function waitForServer() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const res = await fetch(`${BASE}/health`);
      if (res.ok) return;
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Server did not start');
}

(async () => {
  const server = spawn('node', ['server/index.js'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, PORT: String(PORT), DATA_FILE: dataFile },
    stdio: 'ignore',
  });
  try {
    await waitForServer();

    const health = await call('GET', '/health');
    check('health endpoint', health.status === 200 && health.data.service === 'khoroch');

    const login = await call('POST', '/api/auth/login', { email: 'demo@khoroch.app', password: 'Demo@123' });
    check('demo login', login.status === 200 && Boolean(login.data.token));
    const token = login.data.token;

    const badLogin = await call('POST', '/api/auth/login', { email: 'demo@khoroch.app', password: 'wrong' });
    check('wrong password rejected', badLogin.status === 401);

    const list = await call('GET', '/api/transactions', null, token);
    check('seeded transactions (~40)', list.data.transactions.length >= 38);
    check('seed has salary income', list.data.transactions.some((t) => t.category === 'Salary'));
    check('seed has rent expense', list.data.transactions.some((t) => t.category === 'Rent'));

    const added = await call('POST', '/api/transactions', {
      type: 'expense', category: 'Food', amount: 450, date: '2026-12-21', note: 'Test lunch', method: 'bKash',
    }, token);
    check('add transaction', added.status === 201 && added.data.transaction.amount === 450);
    const txId = added.data.transaction.id;

    const edited = await call('PUT', `/api/transactions/${txId}`, {
      type: 'expense', category: 'Food', amount: 500, date: '2026-12-21', note: 'Test lunch edited', method: 'Cash',
    }, token);
    check('edit transaction', edited.status === 200 && edited.data.transaction.amount === 500);

    const invalid = await call('POST', '/api/transactions', { type: 'expense', category: 'Food', amount: -5 }, token);
    check('negative amount rejected', invalid.status === 400);

    const budgets = await call('GET', '/api/budgets', null, token);
    check('seeded budgets', budgets.data.budgets.length >= 4);

    const setBudget = await call('PUT', '/api/budgets', { category: 'Health', limit: 3000 }, token);
    check('set budget', setBudget.data.budgets.some((b) => b.category === 'Health' && b.limit === 3000));

    const csv = await call('GET', '/api/export.csv', null, token);
    check('CSV export', csv.status === 200 && csv.text.startsWith('Date,Type,Category'));

    const deleted = await call('DELETE', `/api/transactions/${txId}`, null, token);
    check('delete transaction', deleted.status === 200);

    const reg = await call('POST', '/api/auth/register', {
      name: 'Test User', email: `test-${Date.now()}@example.com`, password: 'Secret@123',
    });
    check('register new user', reg.status === 201 && Boolean(reg.data.token));

    const noAuth = await call('GET', '/api/transactions');
    check('unauthenticated request rejected', noAuth.status === 401);
  } finally {
    server.kill();
    try { fs.unlinkSync(dataFile); } catch { /* already gone */ }
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
