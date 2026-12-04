import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api.js';

const btn = 'rounded-md border border-border px-3 py-1.5 text-sm hover:border-accent';
const statuses = ['new', 'in_review', 'accepted', 'declined', 'archived'];

export default function Inbox() {
  const [messages, setMessages] = useState([]);
  const [partners, setPartners] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setMessages(await api('/admin/messages'));
      setPartners(await api('/admin/partnerships'));
      setError('');
    } catch (e) {
      setError(e.status === 403 ? 'Only admins can read the inbox.' : e.message);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const act = async (path, body) => {
    try { await api(path, { method: 'PUT', body }); await load(); } catch (e) { setError(e.message); }
  };

  return (
    <div className='space-y-8'>
      {error && <p role='alert' className='rounded-lg border border-red-400/40 p-3 text-sm text-red-400'>{error}</p>}
      <section>
        <h2 className='mb-3 text-xl font-semibold'>Contact messages</h2>
        {messages.length === 0 ? <p className='text-muted'>No messages.</p> : (
          <ul className='space-y-3'>
            {messages.map((m) => (
              <li key={m.id} className={`rounded-xl border border-border p-4 ${m.is_read ? 'opacity-70' : ''}`}>
                <p className='font-medium'>{m.subject}</p>
                <p className='text-sm text-muted'>{m.full_name} ({m.email})</p>
                <p className='mt-2 whitespace-pre-wrap text-sm'>{m.message}</p>
                <button type='button' className={`${btn} mt-3`} onClick={() => act(`/admin/messages/${m.id}`, { is_read: !m.is_read })}>{m.is_read ? 'Mark unread' : 'Mark read'}</button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h2 className='mb-3 text-xl font-semibold'>Partnership inquiries</h2>
        {partners.length === 0 ? <p className='text-muted'>No inquiries.</p> : (
          <ul className='space-y-3'>
            {partners.map((p) => (
              <li key={p.id} className='rounded-xl border border-border p-4'>
                <p className='font-medium'>{p.organization} <span className='text-sm text-muted'>({p.organization_type}, {p.partnership_interest})</span></p>
                <p className='text-sm text-muted'>{p.full_name} ({p.email})</p>
                <p className='mt-2 whitespace-pre-wrap text-sm'>{p.message}</p>
                <select aria-label='Status' className='mt-3 rounded-md border border-border bg-surface px-3 py-1.5 text-sm' value={p.status} onChange={(e) => act(`/admin/partnerships/${p.id}`, { status: e.target.value })}>
                  {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
