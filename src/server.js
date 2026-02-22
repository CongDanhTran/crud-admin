// src/server.js
'use strict';

const express = require('express');
const path = require('path');
const methodOverride = require('method-override');
const session = require('express-session');

// ── Load models (registers them on the sequelize instance) ────────────────────
const { sequelize } = require('./models/index');

// ── Admin router factory ─────────────────────────────────────────────────────
const { createAdminRouter } = require('./admin/router');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PREFIX = '/admin';

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(methodOverride('_method'));        // Enables PUT/DELETE from HTML forms
app.use(session({
  secret: process.env.SESSION_SECRET || 'change-me-in-production',
  resave: false,
  saveUninitialized: true,
  cookie: { secure: false },             // Set secure: true in production with HTTPS
}));

// ── View engine ───────────────────────────────────────────────────────────────
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '..', 'views'));

// ── Mount admin router ────────────────────────────────────────────────────────
// createAdminRouter accepts the Sequelize instance + options.
// It will auto-discover every model registered on `sequelize`.
app.use(
  ADMIN_PREFIX,
  createAdminRouter(sequelize, {
    prefix: ADMIN_PREFIX,
    pageSize: 25,
    excludeModels: [], // e.g. ['Session', 'Migration'] to hide internal models
  })
);

// ── Root redirect ─────────────────────────────────────────────────────────────
app.get('/', (_req, res) => res.redirect(ADMIN_PREFIX));

// ── Error handler ─────────────────────────────────────────────────────────────
app.use((err, req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).send(`
    <h2>Error ${err.status || 500}</h2>
    <pre>${err.message}</pre>
    <a href="${ADMIN_PREFIX}">← Back to admin</a>
  `);
});

// ── Start ─────────────────────────────────────────────────────────────────────
async function start() {
  try {
    await sequelize.authenticate();
    console.log('✅  Database connected');

    // Sync all models (creates tables if they don't exist)
    // Use { force: true } to drop-and-recreate (DESTRUCTIVE)
    // Use { alter: true } to update columns safely
    await sequelize.sync({ alter: true });
    console.log('✅  Models synced');

    app.listen(PORT, () => {
      console.log(`🚀  Admin running at http://localhost:${PORT}${ADMIN_PREFIX}`);
    });
  } catch (err) {
    console.error('❌  Failed to start:', err);
    process.exit(1);
  }
}

start();
