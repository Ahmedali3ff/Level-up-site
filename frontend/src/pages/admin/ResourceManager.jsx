import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api.js';

const inputClass = 'w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-fg focus:border-accent';
const btn = 'rounded-md border border-border px-3 py-1.5 text-sm hover:border-accent';

const toInput = (field, value) => {
  if (value == null) return field.type === 'bool' ? false : '';
  if (field.type === 'date') return String(value).slice(0, 10);
  return value;
};

// Builds the request body: empty text becomes null, numbers become numbers.
function toBody(config, values) {
  const body = {};
  for (const f of config.fields) {
    const v = values[f.name];
    if (f.type === 'bool') body[f.name] = Boolean(v);
    else if (f.type === 'number') body[f.name] = Number(v || 0);
    else if (v === '' || v == null) body[f.name] = f.required ? '' : null;
    else body[f.name] = v;
  }
  return body;
}

export default function ResourceManager({ config }) {
  const [rows, setRows] = useState([]);
  const [editing, setEditing] = useState(null); // null | 'new' | row
  const [values, setValues] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await api(config.path));
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [config.path]);

  useEffect(() => {
    setEditing(null);
    load();
  }, [load]);

  const startEdit = (row) => {
    setEditing(row);
    setValues(row === 'new' ? { ...config.defaults } : Object.fromEntries(config.fields.map((f) => [f.name, toInput(f, row[f.name])])));
    setError('');
  };

  const save = async (event) => {
    event.preventDefault();
    try {
      const body = toBody(config, values);
      if (editing === 'new') await api(config.path, { method: 'POST', body });
      else await api(`${config.path}/${editing.id}`, { method: 'PUT', body });
      setEditing(null);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = async (row) => {
    if (!window.confirm(`Delete "${row[config.titleField]}"?`)) return;
    try {
      await api(`${config.path}/${row.id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const set = (name, v) => setValues((cur) => ({ ...cur, [name]: v }));

  return (
    <div>
      <div className='mb-4 flex items-center justify-between'>
        <h2 className='text-xl font-semibold'>{config.label}</h2>
        {!editing && <button type='button' className={btn} onClick={() => startEdit('new')}>Add</button>}
      </div>
      {error && <p role='alert' className='mb-4 rounded-lg border border-red-400/40 p-3 text-sm text-red-400'>{error}</p>}

      {editing ? (
        <form onSubmit={save} className='space-y-4'>
          {config.fields.map((f) => (
            <div key={f.name}>
              <label htmlFor={`f-${f.name}`} className='mb-1 block text-sm font-medium'>{f.name}{f.required ? ' *' : ''}</label>
              {f.type === 'textarea' && <textarea id={`f-${f.name}`} rows={4} className={inputClass} value={values[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)} />}
              {f.type === 'select' && (
                <select id={`f-${f.name}`} className={inputClass} value={values[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)}>
                  {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              )}
              {f.type === 'bool' && <input id={`f-${f.name}`} type='checkbox' checked={Boolean(values[f.name])} onChange={(e) => set(f.name, e.target.checked)} />}
              {['text', 'url', 'number', 'date'].includes(f.type) && (
                <input id={`f-${f.name}`} type={f.type === 'date' ? 'date' : f.type === 'number' ? 'number' : 'text'} required={f.required} className={inputClass} value={values[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)} />
              )}
            </div>
          ))}
          <div className='flex gap-2'>
            <button type='submit' className='rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90'>Save</button>
            <button type='button' className={btn} onClick={() => setEditing(null)}>Cancel</button>
          </div>
        </form>
      ) : loading ? (
        <p className='text-muted'>Loading...</p>
      ) : rows.length === 0 ? (
        <p className='rounded-xl border border-dashed border-border p-8 text-center text-muted'>Nothing here yet.</p>
      ) : (
        <ul className='divide-y divide-border rounded-xl border border-border'>
          {rows.map((row) => (
            <li key={row.id} className='flex items-center justify-between gap-3 p-3'>
              <span>
                {row[config.titleField]}
                {row.status && <span className='ms-2 text-xs text-muted'>{row.status}</span>}
              </span>
              <span className='flex gap-2'>
                <button type='button' className={btn} onClick={() => startEdit(row)}>Edit</button>
                <button type='button' className={btn} onClick={() => remove(row)}>Delete</button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
