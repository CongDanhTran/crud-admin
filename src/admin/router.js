// src/admin/router.js
// ─────────────────────────────────────────────────────────────────────────────
// Generic CRUD admin router. Drop this into any Express + Sequelize app.
// It introspects every model on the Sequelize instance and auto-generates
// list / create / edit / delete routes — no per-model code needed.
// ─────────────────────────────────────────────────────────────────────────────
'use strict';

const express = require('express');
const { Op } = require('sequelize');
const { getModelMeta, castFormValues } = require('./modelUtils');

/**
 * createAdminRouter(sequelize, options)
 *
 * @param {Sequelize} sequelize  - Your connected Sequelize instance
 * @param {object}   options
 * @param {string}   options.prefix        - Mount prefix shown in breadcrumbs (default '/admin')
 * @param {string}   options.viewsDir      - Absolute path to your EJS views dir
 * @param {number}   options.pageSize      - Rows per list page (default 25)
 * @param {string[]} options.excludeModels - Model names to hide from the admin
 */
function createAdminRouter(sequelize, options = {}) {
  const {
    prefix = '/admin',
    pageSize = 25,
    excludeModels = [],
  } = options;

  const router = express.Router();

  // ── Helpers ────────────────────────────────────────────────────────────────

  /** Return all models registered on the sequelize instance, minus excluded ones. */
  function getModels() {
    return Object.values(sequelize.models).filter(
      (m) => !excludeModels.includes(m.name)
    );
  }

  /** Find a model by name (case-insensitive). Throws 404 if not found. */
  function findModel(name) {
    const model = Object.values(sequelize.models).find(
      (m) => m.name.toLowerCase() === name.toLowerCase()
    );
    if (!model) {
      const err = new Error(`Model "${name}" not found`);
      err.status = 404;
      throw err;
    }
    return model;
  }

  /** Build the common locals injected into every template. */
  function baseLocals(req) {
    return {
      prefix,
      models: getModels().map((m) => ({ name: m.name, slug: m.name.toLowerCase() })),
      flash: req.session?.flash || {},
      _clearFlash: () => { if (req.session) req.session.flash = {}; },
    };
  }

  /** Set a one-shot flash message. */
  function flash(req, type, msg) {
    if (req.session) req.session.flash = { type, msg };
  }

  // ── Routes ─────────────────────────────────────────────────────────────────

  // Dashboard
  router.get('/', async (req, res, next) => {
    try {
      const models = getModels();
      const counts = await Promise.all(
        models.map((m) => m.count().then((c) => ({ name: m.name, count: c })))
      );
      res.render('admin/dashboard', {
        ...baseLocals(req),
        title: 'Admin Dashboard',
        counts,
      });
    } catch (err) { next(err); }
  });

  // ── LIST ──────────────────────────────────────────────────────────────────
  router.get('/:model', async (req, res, next) => {
    try {
      const Model = findModel(req.params.model);
      const meta = getModelMeta(Model);
      const page = Math.max(1, parseInt(req.query.page) || 1);
      const limit = pageSize;
      const offset = (page - 1) * limit;
      const search = req.query.q || '';

      // Build a simple OR search across all string columns
      let where = {};
      if (search) {
        const stringCols = meta.fields
          .filter((f) => ['STRING', 'TEXT', 'CITEXT'].includes(f.type))
          .map((f) => f.name);
        if (stringCols.length) {
          where = {
            [Op.or]: stringCols.map((col) => ({
              [col]: { [Op.iLike]: `%${search}%` },
            })),
          };
        }
      }

      const { count, rows } = await Model.findAndCountAll({
        where,
        limit,
        offset,
        order: [['id', 'DESC']],
      });

      res.render('admin/list', {
        ...baseLocals(req),
        title: `${Model.name} — List`,
        Model,
        meta,
        rows,
        count,
        page,
        pageSize,
        totalPages: Math.ceil(count / limit),
        search,
        slug: req.params.model,
      });
    } catch (err) { next(err); }
  });

  // ── NEW FORM ──────────────────────────────────────────────────────────────
  router.get('/:model/new', (req, res, next) => {
    try {
      const Model = findModel(req.params.model);
      const meta = getModelMeta(Model);
      res.render('admin/form', {
        ...baseLocals(req),
        title: `${Model.name} — New`,
        Model,
        meta,
        record: {},
        errors: [],
        slug: req.params.model,
        action: `${prefix}/${req.params.model}`,
        method: 'POST',
        isNew: true,
      });
    } catch (err) { next(err); }
  });

  // ── CREATE ────────────────────────────────────────────────────────────────
  router.post('/:model', async (req, res, next) => {
    try {
      const Model = findModel(req.params.model);
      const meta = getModelMeta(Model);
      const values = castFormValues(req.body, meta);

      await Model.create(values);
      flash(req, 'success', `${Model.name} created successfully.`);
      res.redirect(`${prefix}/${req.params.model}`);
    } catch (err) {
      if (err.name === 'SequelizeValidationError' || err.name === 'SequelizeUniqueConstraintError') {
        const Model = findModel(req.params.model);
        const meta = getModelMeta(Model);
        return res.render('admin/form', {
          ...baseLocals(req),
          title: `${Model.name} — New`,
          Model,
          meta,
          record: req.body,
          errors: err.errors.map((e) => e.message),
          slug: req.params.model,
          action: `${prefix}/${req.params.model}`,
          method: 'POST',
          isNew: true,
        });
      }
      next(err);
    }
  });

  // ── EDIT FORM ─────────────────────────────────────────────────────────────
  router.get('/:model/:id/edit', async (req, res, next) => {
    try {
      const Model = findModel(req.params.model);
      const meta = getModelMeta(Model);
      const record = await Model.findByPk(req.params.id);
      if (!record) return res.status(404).render('admin/404', { ...baseLocals(req), title: 'Not Found' });

      res.render('admin/form', {
        ...baseLocals(req),
        title: `${Model.name} — Edit #${record.id}`,
        Model,
        meta,
        record: record.toJSON(),
        errors: [],
        slug: req.params.model,
        action: `${prefix}/${req.params.model}/${record.id}?_method=PUT`,
        method: 'POST',
        isNew: false,
      });
    } catch (err) { next(err); }
  });

  // ── UPDATE ────────────────────────────────────────────────────────────────
  router.put('/:model/:id', async (req, res, next) => {
    try {
      const Model = findModel(req.params.model);
      const meta = getModelMeta(Model);
      const record = await Model.findByPk(req.params.id);
      if (!record) return res.status(404).render('admin/404', { ...baseLocals(req), title: 'Not Found' });

      const values = castFormValues(req.body, meta);
      await record.update(values);
      flash(req, 'success', `${Model.name} #${record.id} updated successfully.`);
      res.redirect(`${prefix}/${req.params.model}`);
    } catch (err) {
      if (err.name === 'SequelizeValidationError' || err.name === 'SequelizeUniqueConstraintError') {
        const Model = findModel(req.params.model);
        const meta = getModelMeta(Model);
        return res.render('admin/form', {
          ...baseLocals(req),
          title: `${Model.name} — Edit #${req.params.id}`,
          Model,
          meta,
          record: { id: req.params.id, ...req.body },
          errors: err.errors.map((e) => e.message),
          slug: req.params.model,
          action: `${prefix}/${req.params.model}/${req.params.id}?_method=PUT`,
          method: 'POST',
          isNew: false,
        });
      }
      next(err);
    }
  });

  // ── DELETE ────────────────────────────────────────────────────────────────
  router.delete('/:model/:id', async (req, res, next) => {
    try {
      const Model = findModel(req.params.model);
      const record = await Model.findByPk(req.params.id);
      if (record) await record.destroy();
      flash(req, 'success', `${Model.name} #${req.params.id} deleted.`);
      res.redirect(`${prefix}/${req.params.model}`);
    } catch (err) { next(err); }
  });

  return router;
}

module.exports = { createAdminRouter };
