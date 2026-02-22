# Sequelize CRUD Admin

A **plug-and-play, generic CRUD admin interface** for any Node.js + Express + Sequelize + PostgreSQL application. Drop it in, point it at your Sequelize instance, and every model gets full List / Create / Edit / Delete — with zero per-model code.

---

## Features

| Feature | Details |
|---------|---------|
| 📋 **List view** | Paginated table, inline search across all string columns |
| ✏️ **Create & Edit forms** | Auto-generated from Sequelize model definition |
| 🗑️ **Delete** | With confirmation dialog |
| 🔍 **Search** | Case-insensitive OR search across STRING/TEXT columns |
| 🧠 **Smart type detection** | TEXT→textarea, ENUM/BOOLEAN→select, DATE→date picker, DECIMAL→number, JSON→monospace textarea |
| 📦 **Zero per-model code** | Add a model to Sequelize — it instantly appears in the admin |
| 🔌 **Drop-in router** | `app.use('/admin', createAdminRouter(sequelize))` |

---

## Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Configure your database
```bash
cp .env.example .env
# Edit .env with your PostgreSQL credentials
```

### 3. Define your models
Open `src/models/index.js` and define your Sequelize models (or `require` them from separate files). Any model registered on the `sequelize` instance is automatically picked up.

### 4. Run
```bash
npm start         # production
npm run dev       # development (nodemon)
```

Open **http://localhost:3000/admin**

---

## Project Structure

```
├── src/
│   ├── server.js              # Express app entry point
│   ├── config/
│   │   └── database.js        # Sequelize connection
│   ├── models/
│   │   └── index.js           # Your Sequelize models
│   └── admin/
│       ├── router.js          # Generic CRUD router (core)
│       └── modelUtils.js      # Model introspection + type casting
└── views/
    └── admin/
        ├── _layout_top.ejs    # HTML header + sidebar
        ├── _layout_bottom.ejs # HTML footer
        ├── _flash.ejs         # Flash message partial
        ├── dashboard.ejs      # Model stat cards
        ├── list.ejs           # Paginated table
        ├── form.ejs           # Create / Edit form
        └── 404.ejs            # Not found page
```

---

## Adding Models to an Existing App

If you already have a Sequelize app, you only need **two files**:

```
src/admin/router.js
src/admin/modelUtils.js
```

And the views directory. Then in your `app.js`:

```js
const { createAdminRouter } = require('./admin/router');

app.use('/admin', createAdminRouter(sequelize, {
  prefix:        '/admin',
  pageSize:      25,
  excludeModels: ['SequelizeMeta'], // hide internal tables
}));
```

That's it. Every model on the instance gets full CRUD.

---

## Configuration Options

| Option | Default | Description |
|--------|---------|-------------|
| `prefix` | `'/admin'` | URL prefix shown in breadcrumbs & links |
| `pageSize` | `25` | Rows per page on list view |
| `excludeModels` | `[]` | Model names to hide (e.g. `['SequelizeMeta']`) |

---

## Supported Sequelize Types

| Sequelize Type | Form Control |
|---|---|
| STRING, CHAR, UUID | `<input type="text">` |
| TEXT, CITEXT | `<textarea>` |
| INTEGER, BIGINT, SMALLINT | `<input type="number" step="1">` |
| FLOAT, DOUBLE, DECIMAL | `<input type="number" step="any">` |
| BOOLEAN | `<select>` (true / false) |
| ENUM | `<select>` with all enum values |
| DATE | `<input type="datetime-local">` |
| DATEONLY | `<input type="date">` |
| JSON, JSONB | `<textarea>` (monospace, pretty-printed) |

---

## Security Note

This admin has **no authentication**. Before deploying to production, add authentication middleware:

```js
// Simple example — replace with your real auth
app.use('/admin', (req, res, next) => {
  if (!req.session.isAdmin) return res.redirect('/login');
  next();
});

app.use('/admin', createAdminRouter(sequelize));
```

Or use packages like `passport`, `express-basic-auth`, etc.
