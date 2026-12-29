/**
 * Tiny config-driven form builder for the admin panel.
 * A form is an array of field definitions:
 *   { name: 'seo.title', label, type, required, help, options, col, fields (repeater) ... }
 * `renderFields` turns them into HTML and `coerce` turns the posted body back into clean, typed data,
 * so adding an admin screen is mostly a matter of describing its fields.
 *
 * Types: text, email, password, number, textarea, richtext, select, boolean, image, images,
 *        tags, color, date, datetime, time, repeater, heading
 */

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const getVal = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);

const setVal = (obj, path, value) => {
  const keys = path.split('.');
  const last = keys.pop();
  const target = keys.reduce((o, k) => (o[k] = o[k] && typeof o[k] === 'object' ? o[k] : {}), obj);
  target[last] = value;
};

/** 'seo.title' -> 'seo[title]'; with prefix 'variants[0]' -> 'variants[0][seo][title]' */
const inputName = (path, prefix = '') => {
  const keys = path.split('.');
  return prefix ? prefix + keys.map((k) => `[${k}]`).join('') : keys[0] + keys.slice(1).map((k) => `[${k}]`).join('');
};

const pad = (n) => String(n).padStart(2, '0');
const toDateInput = (v, withTime) => {
  if (!v) return '';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '';
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return withTime ? `${date}T${pad(d.getHours())}:${pad(d.getMinutes())}` : date;
};

const imageTile = (name, url) =>
  `<div class="img-tile"><img src="${esc(url)}" alt=""><input type="hidden" name="${name}" value="${esc(url)}"><button type="button" class="img-remove" title="Remove">&times;</button></div>`;

function renderControl(field, value, name) {
  const req = field.required ? ' required' : '';
  const ph = field.placeholder ? ` placeholder="${esc(field.placeholder)}"` : '';

  switch (field.type) {
    case 'textarea':
      return `<textarea class="input" name="${name}" rows="${field.rows || 4}"${req}${ph}>${esc(value)}</textarea>`;
    case 'richtext':
      return `<div class="richtext"><div class="richtext-editor">${value || ''}</div><textarea name="${name}" hidden>${esc(value)}</textarea></div>`;
    case 'select': {
      const options = (field.options || []).map((o) => (typeof o === 'object' ? o : { value: o, label: o }));
      const blank = field.required ? '' : `<option value="">${esc(field.emptyLabel || '- Select -')}</option>`;
      return `<select class="input" name="${name}"${req}>${blank}${options
        .map((o) => `<option value="${esc(o.value)}"${String(value ?? field.default ?? '') === String(o.value) ? ' selected' : ''}>${esc(o.label)}</option>`)
        .join('')}</select>`;
    }
    case 'boolean': {
      const on = value === undefined ? Boolean(field.default) : Boolean(value);
      return `<label class="switch"><input type="hidden" name="${name}" value="false"><input type="checkbox" name="${name}" value="true"${on ? ' checked' : ''}><span class="switch-track"></span><span class="switch-text">${esc(field.onLabel || 'Yes')}</span></label>`;
    }
    case 'image':
      return `<div class="image-field" data-name="${name}"><div class="img-list">${value ? imageTile(name, value) : ''}</div><button type="button" class="btn btn-soft btn-sm" data-media-pick><i data-lucide="image-plus"></i> Choose image</button></div>`;
    case 'images':
      return `<div class="image-field" data-name="${name}[]" data-multiple="true"><div class="img-list">${(Array.isArray(value) ? value : []).map((u) => imageTile(`${name}[]`, u)).join('')}</div><button type="button" class="btn btn-soft btn-sm" data-media-pick><i data-lucide="image-plus"></i> Add images</button></div>`;
    case 'tags':
      return `<input class="input" type="text" name="${name}" value="${esc(Array.isArray(value) ? value.join(', ') : value)}"${ph || ' placeholder="Comma separated"'}>`;
    case 'color':
      return `<div class="color-field"><input type="color" value="${esc(value || '#000000')}" oninput="this.nextElementSibling.value=this.value"><input class="input" type="text" name="${name}" value="${esc(value)}" pattern="^#[0-9a-fA-F]{6}$" oninput="if(this.validity.valid&&this.value)this.previousElementSibling.value=this.value"></div>`;
    case 'date':
      return `<input class="input" type="date" name="${name}" value="${toDateInput(value)}"${req}>`;
    case 'datetime':
      return `<input class="input" type="datetime-local" name="${name}" value="${toDateInput(value, true)}"${req}>`;
    case 'time':
      return `<input class="input" type="time" name="${name}" value="${esc(value)}"${req}>`;
    case 'number':
      return `<input class="input" type="number" name="${name}" value="${esc(value ?? field.default ?? '')}" step="${field.step || 'any'}"${field.min !== undefined ? ` min="${field.min}"` : ''}${req}${ph}>`;
    case 'password':
      return `<input class="input" type="password" name="${name}" value="" autocomplete="new-password"${ph}>`;
    default:
      return `<input class="input" type="${field.type === 'email' ? 'email' : 'text'}" name="${name}" value="${esc(value ?? field.default ?? '')}"${req}${ph}${field.readonly ? ' readonly' : ''}>`;
  }
}

function renderRepeaterRow(field, rowValue, rowPrefix) {
  return `<div class="repeater-row"><div class="repeater-handle" title="Drag to reorder"><i data-lucide="grip-vertical"></i></div><div class="form-grid">${rowValue && rowValue._id ? `<input type="hidden" name="${rowPrefix}[_id]" value="${esc(rowValue._id)}">` : ''}${renderFields(field.fields, rowValue, rowPrefix)}</div><button type="button" class="repeater-remove" title="Remove"><i data-lucide="trash-2"></i></button></div>`;
}

function renderField(field, values, prefix) {
  if (field.type === 'heading') {
    return `<div class="col-12 form-heading"><h3>${esc(field.label)}</h3>${field.help ? `<p>${esc(field.help)}</p>` : ''}</div>`;
  }
  const name = inputName(field.name, prefix);
  const value = getVal(values || {}, field.name);
  const col = `col-${field.col || 12}`;
  const label = `<label class="label">${esc(field.label)}${field.required ? ' <span class="req">*</span>' : ''}</label>`;
  const help = field.help ? `<p class="help">${esc(field.help)}</p>` : '';

  if (field.type === 'repeater') {
    const rows = Array.isArray(value) ? value : [];
    return `<div class="${col} field"><div class="repeater" data-name="${name}">${label}${help}
      <div class="repeater-rows">${rows.map((row, i) => renderRepeaterRow(field, row, `${name}[${i}]`)).join('')}</div>
      <template>${renderRepeaterRow(field, {}, `${name}[__i__]`)}</template>
      <button type="button" class="btn btn-soft btn-sm repeater-add"><i data-lucide="plus"></i> ${esc(field.addLabel || 'Add row')}</button></div></div>`;
  }
  return `<div class="${col} field">${label}${renderControl(field, value, name)}${help}</div>`;
}

function renderFields(fields, values, prefix = '') {
  return fields.map((f) => renderField(f, values, prefix)).join('');
}

const lastOf = (v) => (Array.isArray(v) ? v[v.length - 1] : v);
const toList = (v) => (v == null || v === '' ? [] : Array.isArray(v) ? v : typeof v === 'object' ? Object.values(v) : [v]);

/** Convert a posted (qs-parsed) body into typed data following the field definitions. */
function coerce(fields, body = {}) {
  const out = {};
  for (const field of fields) {
    if (field.type === 'heading' || field.readonly) continue;
    const raw = getVal(body, field.name);
    let value;

    switch (field.type) {
      case 'number':
        value = raw === '' || raw == null ? (field.required ? 0 : undefined) : Number(raw);
        if (Number.isNaN(value)) value = 0;
        break;
      case 'boolean':
        value = ['true', 'on', '1'].includes(String(lastOf(raw)));
        break;
      case 'tags':
        value = String(raw || '').split(',').map((t) => t.trim()).filter(Boolean);
        break;
      case 'images':
        value = toList(raw).map(String).filter(Boolean);
        break;
      case 'date':
      case 'datetime':
        value = raw ? new Date(raw) : null;
        if (value && Number.isNaN(value.getTime())) value = null;
        break;
      case 'repeater':
        value = toList(raw)
          .filter((row) => row && typeof row === 'object')
          .map((row) => ({ ...(row._id ? { _id: row._id } : {}), ...coerce(field.fields, row) }))
          .filter((row) => field.fields.some((f) => f.type !== 'boolean' && row[f.name] !== undefined && row[f.name] !== '' && row[f.name] !== null));
        break;
      case 'password':
        if (!raw) continue; // blank password = keep the current one
        value = String(raw);
        break;
      default:
        value = raw == null ? '' : String(lastOf(raw)).trim();
        if (field.type === 'select' && value === '' && !field.required) value = field.emptyValue === undefined ? undefined : field.emptyValue;
    }
    setVal(out, field.name, value);
  }
  return out;
}

module.exports = { renderFields, coerce, esc, getVal, setVal };
