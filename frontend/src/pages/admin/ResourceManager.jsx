import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api.js';

const inputClass = 'w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-fg focus:border-accent';
const labelClass = 'mb-1.5 flex items-center gap-2 text-sm font-medium';

const humanize = (name) => name.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
const isArabic = (name) => name.endsWith('_ar');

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

function StatusPill({ value }) {
  const tones = {
    published: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300',
    open: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300',
    active: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300',
    coming_soon: 'border-accent/40 bg-accent/10 text-accent',
    ongoing: 'border-accent/40 bg-accent/10 text-accent',
    closed: 'border-amber-400/40 bg-amber-400/10 text-amber-300',
    postponed: 'border-amber-400/40 bg-amber-400/10 text-amber-300',
  };
  const tone = tones[value] ?? 'border-border bg-surface text-muted';
  return <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${tone}`}>{value.replace(/_/g, ' ')}</span>;
}

export default function ResourceManager({ config }) {
  const [rows, setRows] = useState([]);
  const [editing, setEditing] = useState(null);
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
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
      <div className='mb-5 flex flex-wrap items-center justify-between gap-3'>
        <p className='text-sm text-muted'>{loading ? 'Loading...' : `${rows.length} ${rows.length === 1 ? 'item' : 'items'}`}</p>
        {!editing && (
          <button type='button' onClick={() => startEdit('new')} className='inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand/90'>
            <span aria-hidden='true'>+</span> Add
          </button>
        )}
      </div>

      {error && <p role='alert' className='mb-4 rounded-lg border border-red-400/40 bg-red-400/5 p-3 text-sm text-red-400'>{error}</p>}

      {editing ? (
        <form onSubmit={save} className='rounded-2xl border border-border bg-surface p-5 sm:p-6'>
          <div className='grid gap-4 sm:grid-cols-2'>
            {config.fields.map((f) => (
              <div key={f.name} className={f.type === 'textarea' ? 'sm:col-span-2' : ''}>
                <label htmlFor={`f-${f.name}`} className={labelClass}>
                  {humanize(f.name)}
                  {f.required && <span className='text-red-400'>*</span>}
                  {isArabic(f.name) && <span className='rounded border border-border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted'>AR</span>}
                </label>
                {f.type === 'textarea' && <textarea id={`f-${f.name}`} rows={3} className={inputClass} value={values[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)} />}
                {f.type === 'select' && (
                  <select id={`f-${f.name}`} className={inputClass} value={values[f.name] ?? ''} onChange={(e) => set(f.name, e.target.value)}>
                    {f.options.map((o) => (
                      <option key={o} value={o}>
                        {o.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>
                )}
                {f.type === 'bool' && (
                  <label htmlFor={`f-${f.name}`} className='flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm text-muted'>
                    <input id={`f-${f.name}`} type='checkbox' className='h-4 w-4' checked={Boolean(values[f.name])} onChange={(e) => set(f.name, e.target.checked)} />
                    Yes
                  </label>
                )}
                {['text', 'url', 'number', 'date'].includes(f.type) && (
                  <input
                    id={`f-${f.name}`}
                    type={f.type === 'date' ? 'date' : f.type === 'number' ? 'number' : 'text'}
                    required={f.required}
                    className={inputClass}
                    value={values[f.name] ?? ''}
                    onChange={(e) => set(f.name, e.target.value)}
                  />
                )}
              </div>
            ))}
          </div>
          <div className='mt-6 flex items-center gap-2 border-t border-border pt-4'>
            <button type='submit' className='rounded-lg bg-brand px-5 py-2 text-sm font-medium text-white hover:bg-brand/90'>
              Save
            </button>
            <button type='button' onClick={() => setEditing(null)} className='rounded-lg border border-border px-4 py-2 text-sm text-muted hover:border-accent hover:text-fg'>
              Cancel
            </button>
          </div>
        </form>
      ) : loading ? (
        <div className='space-y-2'>
          {[0, 1, 2].map((i) => (
            <div key={i} className='h-12 animate-pulse rounded-lg border border-border bg-surface' />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className='rounded-2xl border border-dashed border-border p-10 text-center'>
          <p className='font-medium'>Nothing here yet</p>
          <p className='mt-1 text-sm text-muted'>Add the first item and it appears on the site once published.</p>
        </div>
      ) : (
        <div className='overflow-hidden rounded-2xl border border-border'>
          <table className='w-full text-sm'>
            <thead className='bg-surface text-xs uppercase tracking-wider text-muted'>
              <tr>
                <th className='px-4 py-3 text-start font-medium'>Title</th>
                <th className='hidden px-4 py-3 text-start font-medium sm:table-cell'>Status</th>
                <th className='px-4 py-3 text-end font-medium'>Actions</th>
              </tr>
            </thead>
            <tbody className='divide-y divide-border'>
              {rows.map((row) => (
                <tr key={row.id} className='transition-colors hover:bg-surface/60'>
                  <td className='px-4 py-3 font-medium'>{row[config.titleField]}</td>
                  <td className='hidden px-4 py-3 sm:table-cell'>{row.status ? <StatusPill value={row.status} /> : <span className='text-muted'>—</span>}</td>
                  <td className='px-4 py-3'>
                    <div className='flex justify-end gap-2'>
                      <button type='button' onClick={() => startEdit(row)} className='rounded-md border border-border px-3 py-1.5 text-xs text-muted transition-colors hover:border-accent hover:text-fg'>
                        Edit
                      </button>
                      <button type='button' onClick={() => remove(row)} className='rounded-md border border-border px-3 py-1.5 text-xs text-muted transition-colors hover:border-red-400/60 hover:text-red-300'>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
