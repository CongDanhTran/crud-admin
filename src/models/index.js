// src/models/index.js
// ─────────────────────────────────────────────────────────────────────────────
// Define your Sequelize models here (or import them). The admin router will
// automatically discover every model registered on the sequelize instance.
// ─────────────────────────────────────────────────────────────────────────────
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// ── Example Model 1: User ────────────────────────────────────────────────────
const User = sequelize.define('User', {
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    validate: { isEmail: true },
  },
  role: {
    type: DataTypes.ENUM('admin', 'editor', 'viewer'),
    defaultValue: 'viewer',
  },
  active: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
  bio: {
    type: DataTypes.TEXT,
  },
});

// ── Example Model 2: Post ────────────────────────────────────────────────────
const Post = sequelize.define('Post', {
  title: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  body: {
    type: DataTypes.TEXT,
  },
  published: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  views: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  publishedAt: {
    type: DataTypes.DATE,
  },
});

// ── Example Model 3: Product ─────────────────────────────────────────────────
const Product = sequelize.define('Product', {
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  sku: {
    type: DataTypes.STRING,
  },
  price: {
    type: DataTypes.DECIMAL(10, 2),
  },
  stock: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  description: {
    type: DataTypes.TEXT,
  },
});

module.exports = { sequelize, User, Post, Product };
