import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import en from '../../i18n/en.js';

const inputClass = 'w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-fg focus:border-accent';

// Flattens the English dictionary into editable string keys (arrays and objects are skipped).
function flatten(obj, prefix = '') {
  return Object.entries(obj).flatMap(([k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') return [[key, v]];
    if (v && typeof v === 'object' && !Array.isArray(v)) return flatten(v, key);
    return [];
  });
}
const keys = flatten(en).filter(([k]) => !k.startsWith('admin.'));

export default function SiteTextManager() {
  const [overrides, setOverrides] = useState({});
  const [lang, setLang] = useState('en');
  const [key, setKey] = useState(keys[0][0]);
  const [text, setText] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    const rows = await api('/admin/content');
    setOverrides(Object.fromEntries(rows.map((r) => [`${r.language}:${r.section_name}`, r.content])));
  }, []);
  useEffect(() => { load().catch((e) => setMessage(e.message)); }, [load]);

  const current = overrides[`${lang}:${key}`];
  useEffect(() => { setText(current ?? (lang === 'en' ? keys.find(([k]) => k === key)?.[1] ?? '' : '')); }, [key, lang, current]);

  const save = async () => {
    try {
      await api('/admin/content', { method: 'PUT', body: { section_name: key, language: lang, content: text } });
      setMessage('Saved');
      await load();
    } catch (e) { setMessage(e.message); }
  };
  const reset = async () => {
    try {
      await api(`/admin/content?section_name=${encodeURIComponent(key)}&language=${lang}`, { method: 'DELETE' });
      setMessage('Back to the default text');
      await load();
    } catch (e) { setMessage(e.message); }
  };

  return (
    <div className='space-y-4'>
      <h2 className='text-xl font-semibold'>Site text</h2>
      <p className='text-sm text-muted'>Overrides the built-in text for one language. Reset goes back to the default.</p>
      <select className={inputClass} value={lang} onChange={(e) => setLang(e.target.value)}>
        <option value='en'>English</option>
        <option value='ar'>Arabic</option>
      </select>
      <select className={inputClass} value={key} onChange={(e) => setKey(e.target.value)}>
        {keys.map(([k]) => <option key={k} value={k}>{k}{overrides[`${lang}:${k}`] !== undefined ? ' (edited)' : ''}</option>)}
      </select>
      <textarea rows={4} className={inputClass} value={text} onChange={(e) => setText(e.target.value)} />
      <div className='flex gap-2'>
        <button type='button' onClick={save} className='rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand/90'>Save</button>
        {current !== undefined && <button type='button' onClick={reset} className='rounded-md border border-border px-3 py-2 text-sm hover:border-accent'>Reset</button>}
      </div>
      {message && <p role='status' className='text-sm text-muted'>{message}</p>}
    </div>
  );
}
