import { useEffect, useMemo, useState } from 'react';

const EXPENSE_CATS = ['Food', 'Rent', 'Transport', 'Shopping', 'Bills', 'Health', 'Education', 'Entertainment', 'Other'];
const INCOME_CATS = ['Salary', 'Freelance', 'Business', 'Gift', 'Other'];
const METHODS = ['Cash', 'bKash', 'Nagad', 'Card'];
const DONUT_COLORS = ['#d4b978', '#8a94a6', '#b0a58a', '#a68a94', '#7d8c84', '#94a3b8', '#b08a8a', '#6b7c74', '#5c665f'];

const taka = (n) => `৳${Math.round(n).toLocaleString('en-IN')}`;
const monthKey = (date) => date.slice(0, 7);
const thisMonth = () => new Date().toISOString().slice(0, 7);
const today = () => new Date().toISOString().slice(0, 10);

function monthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
}
function lastMonths(count) {
  const out = [];
  const d = new Date();
  d.setDate(1);
  for (let i = count - 1; i >= 0; i -= 1) {
    const x = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`);
  }
  return out;
}

async function api(path, options = {}) {
  const token = localStorage.getItem('khoroch-token');
  const res = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

function BarChart({ transactions }) {
  const months = lastMonths(6);
  const data = months.map((key) => {
    const rows = transactions.filter((t) => monthKey(t.date) === key);
    return {
      key,
      income: rows.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0),
      expense: rows.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
    };
  });
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]));
  const W = 560; const H = 220; const base = 185; const slot = W / data.length;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Income and expense, last 6 months">
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <line key={f} x1="0" x2={W} y1={base - f * 155} y2={base - f * 155} className="grid-line" />
        ))}
        {data.map((d, i) => {
          const x = i * slot + slot / 2;
          const ih = (d.income / max) * 155;
          const eh = (d.expense / max) * 155;
          return (
            <g key={d.key}>
              <rect x={x - 26} y={base - ih} width="22" height={ih} rx="3" className="bar-income">
                <title>{`${monthLabel(d.key)} income ${taka(d.income)}`}</title>
              </rect>
              <rect x={x + 4} y={base - eh} width="22" height={eh} rx="3" className="bar-expense">
                <title>{`${monthLabel(d.key)} expense ${taka(d.expense)}`}</title>
              </rect>
              <text x={x} y={base + 22} textAnchor="middle" className="chart-label">
                {monthLabel(d.key).split(' ')[0]}
              </text>
            </g>
          );
        })}
        <line x1="0" x2={W} y1={base} y2={base} className="axis-line" />
      </svg>
      <div className="legend">
        <span><i className="dot income" /> Income</span>
        <span><i className="dot expense" /> Expense</span>
      </div>
    </div>
  );
}

function Donut({ rows }) {
  const byCat = useMemo(() => {
    const map = {};
    rows.filter((t) => t.type === 'expense').forEach((t) => {
      map[t.category] = (map[t.category] || 0) + t.amount;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [rows]);
  const total = byCat.reduce((s, [, v]) => s + v, 0);
  if (!total) return <p className="muted">No expenses this month yet.</p>;
  const R = 74; const C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 200 200" className="donut" role="img" aria-label="Expense by category">
        <circle cx="100" cy="100" r={R} className="donut-bg" />
        {byCat.map(([cat, value], i) => {
          const frac = value / total;
          const el = (
            <circle
              key={cat} cx="100" cy="100" r={R}
              className="donut-seg"
              stroke={DONUT_COLORS[i % DONUT_COLORS.length]}
              strokeDasharray={`${frac * C} ${C}`}
              strokeDashoffset={-offset * C}
            >
              <title>{`${cat}: ${taka(value)} (${Math.round(frac * 100)}%)`}</title>
            </circle>
          );
          offset += frac;
          return el;
        })}
        <text x="100" y="96" textAnchor="middle" className="donut-total">{taka(total)}</text>
        <text x="100" y="116" textAnchor="middle" className="donut-sub">this month</text>
      </svg>
      <ul className="donut-legend">
        {byCat.map(([cat, value], i) => (
          <li key={cat}>
            <i style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }} />
            <span>{cat}</span>
            <b>{Math.round((value / total) * 100)}%</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('khoroch-user')); } catch { return null; }
  });
  const [view, setView] = useState('dashboard');
  const [transactions, setTransactions] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [notice, setNotice] = useState('');
  const [month, setMonth] = useState(thisMonth());
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('All');
  const [filterType, setFilterType] = useState('all');
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState({});

  const load = async () => {
    const [tx, bg] = await Promise.all([api('/api/transactions'), api('/api/budgets')]);
    setTransactions(tx.transactions);
    setBudgets(bg.budgets);
  };

  useEffect(() => {
    if (user) load().catch((e) => setNotice(e.message));
  }, [user]);

  const monthRows = useMemo(
    () => transactions.filter((t) => monthKey(t.date) === month),
    [transactions, month]
  );
  const balance = transactions.reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0);
  const mIncome = monthRows.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const mExpense = monthRows.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const savingsRate = mIncome ? Math.round(((mIncome - mExpense) / mIncome) * 100) : 0;

  const filtered = useMemo(() => transactions.filter((t) => {
    if (monthKey(t.date) !== month) return false;
    if (filterType !== 'all' && t.type !== filterType) return false;
    if (filterCat !== 'All' && t.category !== filterCat) return false;
    if (search && !`${t.note} ${t.category} ${t.method}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  }), [transactions, month, filterType, filterCat, search]);

  const reportRows = useMemo(() => {
    const map = {};
    monthRows.forEach((t) => {
      if (!map[t.category]) map[t.category] = { category: t.category, income: 0, expense: 0, count: 0 };
      map[t.category][t.type] += t.amount;
      map[t.category].count += 1;
    });
    return Object.values(map).sort((a, b) => (b.expense + b.income) - (a.expense + a.income));
  }, [monthRows]);

  const spentByCat = useMemo(() => {
    const map = {};
    monthRows.filter((t) => t.type === 'expense').forEach((t) => {
      map[t.category] = (map[t.category] || 0) + t.amount;
    });
    return map;
  }, [monthRows]);

  if (!user) return <Auth onLogin={(u) => setUser(u)} />;

  const logout = () => {
    localStorage.removeItem('khoroch-token');
    localStorage.removeItem('khoroch-user');
    setUser(null);
  };

  const saveTx = async (form) => {
    if (editing) {
      await api(`/api/transactions/${editing.id}`, { method: 'PUT', body: JSON.stringify(form) });
      setNotice('Transaction updated.');
    } else {
      await api('/api/transactions', { method: 'POST', body: JSON.stringify(form) });
      setNotice('Transaction added.');
    }
    setEditing(null);
    setShowForm(false);
    await load();
  };

  const deleteTx = async (tx) => {
    if (!window.confirm(`Delete "${tx.note || tx.category}" (${taka(tx.amount)})?`)) return;
    await api(`/api/transactions/${tx.id}`, { method: 'DELETE' });
    setNotice('Transaction deleted.');
    await load();
  };

  const saveBudget = async (category) => {
    const limit = Number(budgetDraft[category]);
    if (Number.isNaN(limit) || limit < 0) return;
    const data = await api('/api/budgets', {
      method: 'PUT', body: JSON.stringify({ category, limit }),
    });
    setBudgets(data.budgets);
    setNotice(limit > 0 ? `Budget for ${category} set to ${taka(limit)}.` : `Budget for ${category} removed.`);
  };

  const exportCsv = async () => {
    const token = localStorage.getItem('khoroch-token');
    const res = await fetch('/api/export.csv', { headers: { Authorization: `Bearer ${token}` } });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'khoroch-transactions.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="logo">khoroch<span>.</span></div>
        <p className="side-label">PERSONAL FINANCE</p>
        <nav>
          {[['dashboard', 'Dashboard'], ['transactions', 'Transactions'], ['budgets', 'Budgets'], ['report', 'Monthly Report']]
            .map(([key, label]) => (
              <button key={key} className={view === key ? 'nav-btn active' : 'nav-btn'} onClick={() => setView(key)}>
                {label}
              </button>
            ))}
        </nav>
        <div className="side-foot">
          <b>{user.name}</b>
          <span>{user.email}</span>
          <button className="btn ghost small" onClick={logout}>Log out</button>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <h1>{view === 'dashboard' ? 'Dashboard' : view === 'transactions' ? 'Transactions' : view === 'budgets' ? 'Budgets' : 'Monthly Report'}</h1>
            <p className="muted">{monthLabel(month)} · all amounts in taka (৳)</p>
          </div>
          <div className="top-actions">
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value || thisMonth())} aria-label="Select month" />
            <button className="btn ghost" onClick={exportCsv}>Export CSV</button>
            <button className="btn" onClick={() => { setEditing(null); setShowForm(true); }}>+ Add transaction</button>
          </div>
        </header>

        {notice && <div className="notice" onClick={() => setNotice('')}>{notice}</div>}

        {view === 'dashboard' && (
          <>
            <section className="stat-grid">
              <div className="card stat">
                <span className="stat-label">CURRENT BALANCE</span>
                <b className={balance < 0 ? 'neg' : ''}>{taka(balance)}</b>
                <small>across all transactions</small>
              </div>
              <div className="card stat">
                <span className="stat-label">INCOME · {monthLabel(month).toUpperCase()}</span>
                <b className="pos">{taka(mIncome)}</b>
                <small>{monthRows.filter((t) => t.type === 'income').length} entries</small>
              </div>
              <div className="card stat">
                <span className="stat-label">EXPENSE · {monthLabel(month).toUpperCase()}</span>
                <b className="neg">{taka(mExpense)}</b>
                <small>{monthRows.filter((t) => t.type === 'expense').length} entries</small>
              </div>
              <div className="card stat">
                <span className="stat-label">SAVINGS RATE</span>
                <b className={savingsRate < 0 ? 'neg' : 'pos'}>{savingsRate}%</b>
                <small>{taka(mIncome - mExpense)} saved this month</small>
              </div>
            </section>

            <section className="grid-2">
              <div className="card">
                <h2>Last 6 months</h2>
                <BarChart transactions={transactions} />
              </div>
              <div className="card">
                <h2>Expense by category</h2>
                <Donut rows={monthRows} />
              </div>
            </section>

            <section className="card">
              <div className="card-head">
                <h2>Recent transactions</h2>
                <button className="link-btn" onClick={() => setView('transactions')}>View all →</button>
              </div>
              <TxTable rows={transactions.slice(0, 8)} onEdit={(t) => { setEditing(t); setShowForm(true); }} onDelete={deleteTx} />
            </section>
          </>
        )}

        {view === 'transactions' && (
          <section className="card">
            <div className="filters">
              <input
                className="search" placeholder="Search note, category, method…"
                value={search} onChange={(e) => setSearch(e.target.value)}
              />
              <select value={filterType} onChange={(e) => setFilterType(e.target.value)}>
                <option value="all">All types</option>
                <option value="income">Income</option>
                <option value="expense">Expense</option>
              </select>
              <select value={filterCat} onChange={(e) => setFilterCat(e.target.value)}>
                <option>All</option>
                {[...EXPENSE_CATS, ...INCOME_CATS.filter((c) => c !== 'Other')].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <p className="muted small-text">
              {filtered.length} transaction(s) in {monthLabel(month)} ·
              income {taka(filtered.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0))} ·
              expense {taka(filtered.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0))}
            </p>
            <TxTable rows={filtered} onEdit={(t) => { setEditing(t); setShowForm(true); }} onDelete={deleteTx} />
          </section>
        )}

        {view === 'budgets' && (
          <section className="card">
            <h2>Monthly budgets · {monthLabel(month)}</h2>
            <p className="muted">Set a limit per category. Progress uses this month's spending. Set 0 to remove a budget.</p>
            <div className="budget-list">
              {EXPENSE_CATS.map((cat) => {
                const budget = budgets.find((b) => b.category === cat);
                const spent = spentByCat[cat] || 0;
                const pct = budget ? Math.min(100, Math.round((spent / budget.limit) * 100)) : 0;
                const over = budget && spent > budget.limit;
                return (
                  <div key={cat} className="budget-row">
                    <div className="budget-info">
                      <b>{cat}</b>
                      <span className="muted">
                        {taka(spent)} spent{budget ? ` of ${taka(budget.limit)}` : ' · no budget set'}
                      </span>
                      {over && <span className="over">⚠ Over budget by {taka(spent - budget.limit)}</span>}
                      {budget && (
                        <div className="progress">
                          <i className={over ? 'fill over-fill' : 'fill'} style={{ width: `${pct}%` }} />
                        </div>
                      )}
                    </div>
                    <div className="budget-edit">
                      <input
                        type="number" min="0" placeholder={budget ? String(budget.limit) : 'Limit ৳'}
                        value={budgetDraft[cat] ?? ''}
                        onChange={(e) => setBudgetDraft({ ...budgetDraft, [cat]: e.target.value })}
                      />
                      <button className="btn ghost small" onClick={() => saveBudget(cat)}>Save</button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {view === 'report' && (
          <section className="card">
            <h2>{monthLabel(month)} report</h2>
            <div className="report-summary">
              <span>Income <b className="pos">{taka(mIncome)}</b></span>
              <span>Expense <b className="neg">{taka(mExpense)}</b></span>
              <span>Net <b className={mIncome - mExpense < 0 ? 'neg' : 'pos'}>{taka(mIncome - mExpense)}</b></span>
              <span>Savings rate <b>{savingsRate}%</b></span>
            </div>
            <table className="table">
              <thead>
                <tr><th>Category</th><th>Entries</th><th className="right">Income</th><th className="right">Expense</th><th className="right">Share of expense</th></tr>
              </thead>
              <tbody>
                {reportRows.map((r) => (
                  <tr key={r.category}>
                    <td><b>{r.category}</b></td>
                    <td>{r.count}</td>
                    <td className="right pos">{r.income ? taka(r.income) : '—'}</td>
                    <td className="right neg">{r.expense ? taka(r.expense) : '—'}</td>
                    <td className="right">{mExpense && r.expense ? `${Math.round((r.expense / mExpense) * 100)}%` : '—'}</td>
                  </tr>
                ))}
                {!reportRows.length && <tr><td colSpan="5" className="muted">No transactions this month.</td></tr>}
              </tbody>
            </table>
          </section>
        )}
      </main>

      {showForm && (
        <TxForm
          initial={editing}
          onClose={() => { setShowForm(false); setEditing(null); }}
          onSave={saveTx}
        />
      )}
    </div>
  );
}

function TxTable({ rows, onEdit, onDelete }) {
  if (!rows.length) return <p className="muted">No transactions found.</p>;
  return (
    <table className="table">
      <thead>
        <tr><th>Date</th><th>Category</th><th>Note</th><th>Method</th><th className="right">Amount</th><th /></tr>
      </thead>
      <tbody>
        {rows.map((t) => (
          <tr key={t.id}>
            <td className="mono">{t.date}</td>
            <td><span className="chip">{t.category}</span></td>
            <td>{t.note || '—'}</td>
            <td className="muted">{t.method}</td>
            <td className={`right amount ${t.type === 'income' ? 'pos' : 'neg'}`}>
              {t.type === 'income' ? '+' : '−'}{taka(t.amount)}
            </td>
            <td className="row-actions">
              <button className="link-btn" onClick={() => onEdit(t)}>Edit</button>
              <button className="link-btn danger" onClick={() => onDelete(t)}>Delete</button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function TxForm({ initial, onClose, onSave }) {
  const [form, setForm] = useState(initial || {
    type: 'expense', category: 'Food', amount: '', date: today(), note: '', method: 'Cash',
  });
  const [error, setError] = useState('');
  const cats = form.type === 'income' ? INCOME_CATS : EXPENSE_CATS;

  const set = (key, value) => {
    const next = { ...form, [key]: value };
    if (key === 'type') next.category = value === 'income' ? 'Salary' : 'Food';
    setForm(next);
  };

  const submit = async () => {
    try {
      await onSave({ ...form, amount: Number(form.amount) });
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>✕</button>
        <h2>{initial ? 'Edit transaction' : 'Add transaction'}</h2>
        <div className="type-toggle">
          <button className={form.type === 'expense' ? 'toggle active expense' : 'toggle'} onClick={() => set('type', 'expense')}>Expense</button>
          <button className={form.type === 'income' ? 'toggle active income' : 'toggle'} onClick={() => set('type', 'income')}>Income</button>
        </div>
        <label>Amount (৳)</label>
        <input type="number" min="1" value={form.amount} onChange={(e) => set('amount', e.target.value)} placeholder="e.g. 1500" autoFocus />
        <div className="form-2">
          <div>
            <label>Category</label>
            <select value={form.category} onChange={(e) => set('category', e.target.value)}>
              {cats.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label>Date</label>
            <input type="date" value={form.date} onChange={(e) => set('date', e.target.value)} />
          </div>
        </div>
        <div className="form-2">
          <div>
            <label>Payment method</label>
            <select value={form.method} onChange={(e) => set('method', e.target.value)}>
              {METHODS.map((m) => <option key={m}>{m}</option>)}
            </select>
          </div>
          <div>
            <label>Note</label>
            <input value={form.note} onChange={(e) => set('note', e.target.value)} placeholder="What was it for?" />
          </div>
        </div>
        {error && <div className="error">{error}</div>}
        <button className="btn full" onClick={submit}>{initial ? 'Save changes' : 'Add transaction'}</button>
      </div>
    </div>
  );
}

function Auth({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: 'demo@khoroch.app', password: 'Demo@123' });
  const [error, setError] = useState('');

  const submit = async () => {
    try {
      const data = await api(`/api/auth/${mode}`, { method: 'POST', body: JSON.stringify(form) });
      localStorage.setItem('khoroch-token', data.token);
      localStorage.setItem('khoroch-user', JSON.stringify(data.user));
      onLogin(data.user);
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="logo big">khoroch<span>.</span></div>
        <p className="muted">Track every taka — income, expenses, budgets and monthly reports, calmly.</p>
        <div className="type-toggle">
          <button className={mode === 'login' ? 'toggle active' : 'toggle'} onClick={() => setMode('login')}>Log in</button>
          <button className={mode === 'register' ? 'toggle active' : 'toggle'} onClick={() => setMode('register')}>Register</button>
        </div>
        {mode === 'register' && (
          <>
            <label>Name</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Your name" />
          </>
        )}
        <label>Email</label>
        <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" />
        <label>Password</label>
        <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••••"
          onKeyDown={(e) => e.key === 'Enter' && submit()} />
        {error && <div className="error">{error}</div>}
        <button className="btn full" onClick={submit}>{mode === 'login' ? 'Log in' : 'Create account'}</button>
        <p className="demo-hint mono">DEMO · demo@khoroch.app / Demo@123</p>
      </div>
    </div>
  );
}
