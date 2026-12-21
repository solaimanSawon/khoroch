# Khoroch — Personal Expense Tracker

**▶ Live Demo: [https://khoroch-sooty.vercel.app](https://khoroch-sooty.vercel.app)**

A calm, deep finance dashboard for Bangladeshi users. Track income and
expenses in taka (৳), set monthly budgets, and see where your money goes.

## Features

- **Auth** — register / log in with JWT (bcrypt-hashed passwords)
- **Dashboard** — current balance, monthly income / expense, savings rate,
  SVG bar chart of the last 6 months, SVG donut of spending by category,
  recent transactions
- **Transactions** — add, edit and delete income & expense entries with
  category, date, note and payment method (Cash / bKash / Nagad / Card);
  search plus filter by month, category and type
- **Budgets** — per-category monthly limits with progress bars and
  over-budget warnings
- **Monthly report** — category breakdown table with income, expense and
  share of total spending
- **CSV export** — download all transactions as a spreadsheet-ready CSV

## Demo account

| Email | Password |
| --- | --- |
| `demo@khoroch.app` | `Demo@123` |

The demo account is seeded with ~40 transactions across the last three
months (salary, rent, food, transport, shopping, bills, health, education)
plus sample budgets.

## Stack

- React 19 + Vite frontend
- Express 5 API serving the built frontend
- JSON-file data store (`server/data.json`, created from seed on first run,
  gitignored)

## Run locally

```bash
npm install --include=dev
npm run build
npm start        # http://localhost:3000
```

On Windows you can also double-click `start.bat`.

For frontend development with hot reload:

```bash
npm start        # terminal 1 — API on :3000
npm run dev      # terminal 2 — Vite on :5173 (proxies /api)
```

## Test

```bash
npm test
```

Runs a smoke test against a throwaway data file: health, demo login,
seeded data, transaction CRUD, budgets, CSV export and registration.

## Deploy

`render.yaml` is included for a free Render web service (Singapore region).
Note the JSON store lives on the instance disk, so data resets when the
free instance is redeployed — swap in a database for production use.
