import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createContentRouter } from '../src/routes/content.routes.js';
import { createAdminRouter } from '../src/routes/admin.routes.js';

// Fake database: records every call and answers with whatever `reply` returns.
function setup({ reply = () => ({ rows: [], rowCount: 0 }), allow = true, allowInbox = true } = {}) {
  const calls = [];
  const query = async (sql, params = []) => {
    calls.push({ sql: sql.replace(/\s+/g, ' ').trim(), params });
    return reply(sql, params);
  };
  const app = express();
  app.use(express.json());
  const auth = (req, res, next) => (allow ? next() : res.status(401).json({ error: 'Authentication required' }));
  const inboxAuth = (req, res, next) => (allowInbox ? next() : res.status(403).json({ error: 'forbidden' }));
  app.use('/api/admin', createAdminRouter({ query, auth, inboxAuth }));
  app.use('/api', createContentRouter({ query }));
  app.use((err, req, res, next) => res.status(500).json({ error: 'Internal server error' })); // eslint-disable-line no-unused-vars
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const call = async (path, { method = 'GET', body } = {}) => {
    const res = await fetch(base + path, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
    let data = null;
    try { data = await res.json(); } catch { /* empty */ }
    return { status: res.status, data };
  };
  return { calls, call, close: () => server.close() };
}

test('public lists only return published rows', async () => {
  const t = setup({ reply: () => ({ rows: [{ id: 1 }] }) });
  for (const [path, where] of [
    ['/programs', 'is_published = true'],
    ['/activities', "status = 'published'"],
    ['/announcements', "status = 'published'"],
    ['/opportunities', "status = 'open'"],
    ['/social-links', 'is_visible = true'],
  ]) {
    const r = await t.call(path);
    assert.equal(r.status, 200);
    assert.ok(t.calls.at(-1).sql.includes(where), `${path} should filter by ${where}`);
  }
  t.close();
});

test('site content maps section to text and validates lang', async () => {
  const t = setup({ reply: () => ({ rows: [{ section_name: 'home.title', content: 'Hello' }] }) });
  assert.deepEqual((await t.call('/content?lang=ar')).data, { 'home.title': 'Hello' });
  assert.deepEqual(t.calls.at(-1).params, ['ar']);
  assert.equal((await t.call('/content?lang=fr')).status, 400);
  t.close();
});

test('contact form stores a valid message and rejects bad input', async () => {
  const t = setup();
  const ok = await t.call('/contact', { method: 'POST', body: { fullName: 'A', email: 'a@b.co', subject: 's', message: 'm' } });
  assert.equal(ok.status, 201);
  assert.deepEqual(t.calls.at(-1).params, ['A', 'a@b.co', 's', 'm']);
  const before = t.calls.length;
  assert.equal((await t.call('/contact', { method: 'POST', body: { fullName: 'A', email: 'nope', subject: 's', message: 'm' } })).status, 400);
  assert.equal(t.calls.length, before);
  t.close();
});

test('partnership form maps camelCase to columns', async () => {
  const t = setup();
  const r = await t.call('/partnerships', { method: 'POST', body: { fullName: 'A', organization: 'O', email: 'a@b.co', organizationType: 'ngo', partnershipInterest: 'events', message: 'm' } });
  assert.equal(r.status, 201);
  assert.deepEqual(t.calls.at(-1).params, ['A', 'O', 'a@b.co', 'ngo', 'events', 'm']);
  t.close();
});

test('admin routes require auth', async () => {
  const t = setup({ allow: false });
  assert.equal((await t.call('/admin/programs')).status, 401);
  assert.equal((await t.call('/admin/programs', { method: 'POST', body: { title: 'x', slug: 'x' } })).status, 401);
  assert.equal(t.calls.length, 0);
  t.close();
});

test('admin create validates and uses parameters', async () => {
  const t = setup({ reply: (sql, p) => ({ rows: [{ id: 5, title: p[0] }] }) });
  const bad = await t.call('/admin/programs', { method: 'POST', body: { title: 'x', slug: 'Bad Slug' } });
  assert.equal(bad.status, 400);
  const unknown = await t.call('/admin/programs', { method: 'POST', body: { title: 'x', slug: 'x', id: 1 } });
  assert.equal(unknown.status, 400, 'unknown columns are rejected');
  const inject = await t.call('/admin/programs', { method: 'POST', body: { title: "x'); DROP TABLE programs;--", slug: 'ok-slug', status: 'open', is_published: true } });
  assert.equal(inject.status, 201);
  const c = t.calls.at(-1);
  assert.ok(!c.sql.includes('DROP'));
  assert.deepEqual(c.params, ["x'); DROP TABLE programs;--", 'ok-slug', 'open', true]);
  t.close();
});

test('admin update only touches given fields and handles missing rows', async () => {
  const t = setup({ reply: () => ({ rows: [] }) });
  assert.equal((await t.call('/admin/activities/3', { method: 'PUT', body: { status: 'published' } })).status, 404);
  assert.match(t.calls.at(-1).sql, /^UPDATE activities SET status = \$1 WHERE id = \$2 RETURNING \*$/);
  assert.equal((await t.call('/admin/activities/3', { method: 'PUT', body: {} })).status, 400);
  assert.equal((await t.call('/admin/activities/abc', { method: 'PUT', body: { status: 'draft' } })).status, 400);
  assert.equal((await t.call('/admin/activities/3', { method: 'PUT', body: { status: 'nope' } })).status, 400);
  t.close();
});

test('admin delete returns 204 or 404', async () => {
  let n = 1;
  const t = setup({ reply: () => ({ rows: [], rowCount: n }) });
  assert.equal((await t.call('/admin/statistics/2', { method: 'DELETE' })).status, 204);
  n = 0;
  assert.equal((await t.call('/admin/statistics/2', { method: 'DELETE' })).status, 404);
  t.close();
});

test('duplicate slug gives 409', async () => {
  const t = setup({ reply: () => { throw Object.assign(new Error('dup'), { code: '23505' }); } });
  assert.equal((await t.call('/admin/programs', { method: 'POST', body: { title: 'x', slug: 'x' } })).status, 409);
  t.close();
});

test('site content upsert and validation', async () => {
  const t = setup({ reply: (s, p) => ({ rows: [{ section_name: p[0], language: p[1], content: p[2] }] }) });
  const ok = await t.call('/admin/content', { method: 'PUT', body: { section_name: 'home.title', language: 'en', content: 'Hi' } });
  assert.equal(ok.status, 200);
  assert.match(t.calls.at(-1).sql, /ON CONFLICT \(section_name, language\)/);
  assert.equal((await t.call('/admin/content', { method: 'PUT', body: { section_name: 'a b', language: 'en', content: 'x' } })).status, 400);
  assert.equal((await t.call('/admin/content', { method: 'PUT', body: { section_name: 'a', language: 'fr', content: 'x' } })).status, 400);
  t.close();
});

test('inbox needs the stricter role', async () => {
  const t = setup({ allowInbox: false });
  assert.equal((await t.call('/admin/messages')).status, 403);
  assert.equal((await t.call('/admin/partnerships')).status, 403);
  assert.equal((await t.call('/admin/programs')).status, 200);
  t.close();
});

test('inbox updates', async () => {
  const t = setup({ reply: () => ({ rows: [{ id: 1 }] }) });
  assert.equal((await t.call('/admin/messages/1', { method: 'PUT', body: { is_read: true } })).status, 200);
  assert.equal((await t.call('/admin/partnerships/1', { method: 'PUT', body: { status: 'accepted' } })).status, 200);
  assert.equal((await t.call('/admin/partnerships/1', { method: 'PUT', body: { status: 'weird' } })).status, 400);
  assert.equal((await t.call('/admin/partnerships/1', { method: 'PUT', body: {} })).status, 400);
  t.close();
});

test('creating an announcement without a date omits publication_date so the column default wins', async () => {
  const t = setup({ reply: () => ({ rows: [{ id: 7, title: 'Hello' }] }) });
  const r = await t.call('/admin/announcements', { method: 'POST', body: { title: 'Hello', publication_date: null, status: 'published' } });
  assert.equal(r.status, 201);
  const insert = t.calls.at(-1);
  assert.ok(!insert.sql.includes('publication_date'), insert.sql);
  assert.deepEqual(insert.params, ['Hello', 'published']);
  t.close();
});

test('an explicit publication date is still written', async () => {
  const t = setup({ reply: () => ({ rows: [{ id: 8 }] }) });
  await t.call('/admin/announcements', { method: 'POST', body: { title: 'Dated', publication_date: '2026-05-01T10:00:00Z' } });
  const insert = t.calls.at(-1);
  assert.ok(insert.sql.includes('publication_date'), insert.sql);
  assert.equal(insert.params.at(-1), '2026-05-01T10:00:00Z');
  t.close();
});
