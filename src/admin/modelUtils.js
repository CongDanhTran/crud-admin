// src/admin/modelUtils.js
// ─────────────────────────────────────────────────────────────────────────────
// Utilities that introspect a Sequelize model's rawAttributes to:
//   1. Build field metadata used to render forms
//   2. Cast HTML form strings back to the correct JS types before saving
// ─────────────────────────────────────────────────────────────────────────────
'use strict';

const { DataTypes } = require('sequelize');

// Sequelize type names we consider "string-like" for search purposes
const STRING_TYPES = new Set(['STRING', 'TEXT', 'CITEXT', 'CHAR', 'UUID']);

// Columns that are managed by Sequelize itself — hide from forms
const SKIP_COLUMNS = new Set(['id', 'createdAt', 'updatedAt', 'deletedAt']);

/**
 * Derive a human-readable label from a camelCase or snake_case column name.
 */
function toLabel(name) {
  return name
    .replace(/([A-Z])/g, ' $1')
    .replace(/_/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase())
    .trim();
}

/**
 * Map a Sequelize DataType to an HTML input descriptor.
 *
 * Returns: { inputType, tag, options, step }
 *   inputType  — <input type="...">
 *   tag        — 'input' | 'textarea' | 'select'
 *   options    — array of strings for ENUM selects
 *   step       — step attribute for numeric inputs
 */
function mapType(attr) {
  const typeName = attr.type?.key || attr.type?.constructor?.name || 'STRING';

  switch (typeName) {
    case 'TEXT':
    case 'CITEXT':
      return { tag: 'textarea', inputType: null };

    case 'BOOLEAN':
      return { tag: 'select', inputType: null, options: ['', 'true', 'false'] };

    case 'INTEGER':
    case 'BIGINT':
    case 'SMALLINT':
      return { tag: 'input', inputType: 'number', step: '1' };

    case 'FLOAT':
    case 'REAL':
    case 'DOUBLE':
    case 'DECIMAL':
    case 'NUMERIC':
      return { tag: 'input', inputType: 'number', step: 'any' };

    case 'DATE':
    case 'DATEONLY':
      return { tag: 'input', inputType: typeName === 'DATEONLY' ? 'date' : 'datetime-local' };

    case 'ENUM': {
      const opts = attr.type?.values || [];
      return { tag: 'select', inputType: null, options: ['', ...opts] };
    }

    case 'JSON':
    case 'JSONB':
      return { tag: 'textarea', inputType: null, isJson: true };

    default:
      return { tag: 'input', inputType: 'text' };
  }
}

/**
 * getModelMeta(Model) → { fields, listFields }
 *
 * fields      — full metadata for form rendering
 * listFields  — subset to show in the list table (first 6 non-hidden columns)
 */
function getModelMeta(Model) {
  const attrs = Model.rawAttributes;

  const fields = Object.entries(attrs)
    .filter(([name]) => !SKIP_COLUMNS.has(name))
    .map(([name, attr]) => {
      const typeInfo = mapType(attr);
      return {
        name,
        label: toLabel(name),
        required: attr.allowNull === false && attr.defaultValue === undefined,
        defaultValue: attr.defaultValue,
        type: attr.type?.key || attr.type?.constructor?.name || 'STRING',
        ...typeInfo,
      };
    });

  // For the list view: show id + first 5 user fields
  const listFields = [
    { name: 'id', label: 'ID', type: 'INTEGER', tag: 'input', inputType: 'number' },
    ...fields.slice(0, 5),
    { name: 'createdAt', label: 'Created At', type: 'DATE', tag: 'input', inputType: 'datetime-local' },
  ];

  return { fields, listFields };
}

/**
 * castFormValues(body, meta) → object
 *
 * HTML forms submit everything as strings. This function uses the field
 * metadata to convert values to the correct JS types before passing to
 * Sequelize's create/update.
 */
function castFormValues(body, meta) {
  const result = {};

  for (const field of meta.fields) {
    const raw = body[field.name];

    // Skip fields not submitted
    if (raw === undefined) continue;

    // Empty string → null (unless it's a string type)
    if (raw === '' && !STRING_TYPES.has(field.type)) {
      result[field.name] = null;
      continue;
    }

    switch (field.type) {
      case 'INTEGER':
      case 'BIGINT':
      case 'SMALLINT':
        result[field.name] = raw === '' ? null : parseInt(raw, 10);
        break;

      case 'FLOAT':
      case 'REAL':
      case 'DOUBLE':
      case 'DECIMAL':
      case 'NUMERIC':
        result[field.name] = raw === '' ? null : parseFloat(raw);
        break;

      case 'BOOLEAN':
        if (raw === 'true') result[field.name] = true;
        else if (raw === 'false') result[field.name] = false;
        else result[field.name] = null;
        break;

      case 'DATE':
        result[field.name] = raw === '' ? null : new Date(raw);
        break;

      case 'JSON':
      case 'JSONB':
        try {
          result[field.name] = raw === '' ? null : JSON.parse(raw);
        } catch {
          result[field.name] = raw; // Let Sequelize validation catch it
        }
        break;

      default:
        result[field.name] = raw;
    }
  }

  return result;
}

module.exports = { getModelMeta, castFormValues, toLabel, STRING_TYPES };
