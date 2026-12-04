import { Router } from 'express';
import { z } from 'zod';
import { resources, validateCreate, validateUpdate, issuesToMessage } from '../content/resources.js';

const idParam = z.coerce.number().int().positive();

// Columns declared NOT NULL DEFAULT ... must be omitted when the client sends null, so the default wins.
const isDefaultNull = (def, key, value) => value === null && (def.defaultsOnNull ?? []).includes(key);

// Admin editing API. `auth` is the middleware list that authenticates and authorises the caller
// (requireAuth + requireRole in the real app). Content managers edit content; inbox needs admin.
export function createAdminRouter({ query, auth, inboxAuth = auth }) {
  const router = Router();
  router.use(auth);

  for (const [name, def] of Object.entries(resources)) {
    const base = `/${name.replace('_', '-')}`;
    const cols = Object.keys(def.fields);

    router.get(base, async (req, res, next) => {
      try {
        const { rows } = await query(`SELECT * FROM ${def.table} ORDER BY ${def.order}`);
        res.json(rows);
      } catch (err) {
        next(err);
      }
    });

    router.post(base, async (req, res, next) => {
      const parsed = validateCreate(def, req.body);
      if (!parsed.success) return res.status(400).json({ error: issuesToMessage(parsed.error) });
      const keys = Object.keys(parsed.data).filter((k) => parsed.data[k] !== undefined && cols.includes(k) && !isDefaultNull(def, k, parsed.data[k]));
      try {
        const { rows } = await query(
          `INSERT INTO ${def.table} (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
          keys.map((k) => parsed.data[k])
        );
        return res.status(201).json(rows[0]);
      } catch (err) {
        if (err.code === '23505') return res.status(409).json({ error: 'That value already exists' });
        if (err.code === '23503') return res.status(400).json({ error: 'Referenced item does not exist' });
        return next(err);
      }
    });

    router.put(`${base}/:id`, async (req, res, next) => {
      const id = idParam.safeParse(req.params.id);
      if (!id.success) return res.status(400).json({ error: 'Invalid id' });
      const parsed = validateUpdate(def, req.body);
      if (!parsed.success) return res.status(400).json({ error: issuesToMessage(parsed.error) });
      const keys = Object.keys(parsed.data).filter((k) => parsed.data[k] !== undefined && cols.includes(k) && !isDefaultNull(def, k, parsed.data[k]));
      try {
        const { rows } = await query(
          `UPDATE ${def.table} SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(', ')} WHERE id = $${keys.length + 1} RETURNING *`,
          [...keys.map((k) => parsed.data[k]), id.data]
        );
        if (!rows[0]) return res.status(404).json({ error: 'Not found' });
        return res.json(rows[0]);
      } catch (err) {
        if (err.code === '23505') return res.status(409).json({ error: 'That value already exists' });
        if (err.code === '23503') return res.status(400).json({ error: 'Referenced item does not exist' });
        return next(err);
      }
    });

    router.delete(`${base}/:id`, async (req, res, next) => {
      const id = idParam.safeParse(req.params.id);
      if (!id.success) return res.status(400).json({ error: 'Invalid id' });
      try {
        const { rowCount } = await query(`DELETE FROM ${def.table} WHERE id = $1`, [id.data]);
        return rowCount ? res.status(204).end() : res.status(404).json({ error: 'Not found' });
      } catch (err) {
        return next(err);
      }
    });
  }

  // Site copy overrides, one row per (section, language).
  router.get('/content', async (req, res, next) => {
    try {
      const { rows } = await query('SELECT section_name, language, content, updated_at FROM website_content ORDER BY section_name, language');
      res.json(rows);
    } catch (err) {
      next(err);
    }
  });

  const contentSchema = z.object({
    section_name: z.string().trim().min(1).max(120).regex(/^[A-Za-z0-9_.-]+$/),
    language: z.enum(['en', 'ar']),
    content: z.string().max(20000),
  });

  router.put('/content', async (req, res, next) => {
    const parsed = contentSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: issuesToMessage(parsed.error) });
    const d = parsed.data;
    try {
      const { rows } = await query(
        `INSERT INTO website_content (section_name, language, content) VALUES ($1, $2, $3)
         ON CONFLICT (section_name, language) DO UPDATE SET content = EXCLUDED.content, updated_at = now() RETURNING *`,
        [d.section_name, d.language, d.content]
      );
      return res.json(rows[0]);
    } catch (err) {
      return next(err);
    }
  });

  router.delete('/content', async (req, res, next) => {
    const parsed = contentSchema.pick({ section_name: true, language: true }).safeParse(req.query);
    if (!parsed.success) return res.status(400).json({ error: issuesToMessage(parsed.error) });
    try {
      const { rowCount } = await query('DELETE FROM website_content WHERE section_name = $1 AND language = $2', [parsed.data.section_name, parsed.data.language]);
      return rowCount ? res.status(204).end() : res.status(404).json({ error: 'Not found' });
    } catch (err) {
      return next(err);
    }
  });

  // Inbox: contact messages and partnership inquiries (admin role and above).
  router.get('/messages', inboxAuth, async (req, res, next) => {
    try {
      const { rows } = await query('SELECT * FROM contact_messages ORDER BY submitted_at DESC LIMIT 500');
      res.json(rows);
    } catch (err) {
      next(err);
    }
  });

  router.put('/messages/:id', inboxAuth, async (req, res, next) => {
    const id = idParam.safeParse(req.params.id);
    const body = z.object({ is_read: z.boolean() }).strict().safeParse(req.body);
    if (!id.success || !body.success) return res.status(400).json({ error: 'Invalid request' });
    try {
      const { rows } = await query('UPDATE contact_messages SET is_read = $1 WHERE id = $2 RETURNING *', [body.data.is_read, id.data]);
      return rows[0] ? res.json(rows[0]) : res.status(404).json({ error: 'Not found' });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/partnerships', inboxAuth, async (req, res, next) => {
    try {
      const { rows } = await query('SELECT * FROM partnership_inquiries ORDER BY submitted_at DESC LIMIT 500');
      res.json(rows);
    } catch (err) {
      next(err);
    }
  });

  router.put('/partnerships/:id', inboxAuth, async (req, res, next) => {
    const id = idParam.safeParse(req.params.id);
    const body = z
      .object({ status: z.enum(['new', 'in_review', 'accepted', 'declined', 'archived']).optional(), internal_notes: z.string().max(5000).nullable().optional() })
      .strict()
      .safeParse(req.body);
    if (!id.success || !body.success || Object.keys(body.data).length === 0) return res.status(400).json({ error: 'Invalid request' });
    const keys = Object.keys(body.data);
    try {
      const { rows } = await query(
        `UPDATE partnership_inquiries SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(', ')} WHERE id = $${keys.length + 1} RETURNING *`,
        [...keys.map((k) => body.data[k]), id.data]
      );
      return rows[0] ? res.json(rows[0]) : res.status(404).json({ error: 'Not found' });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
