import { Router } from 'express';
import { z } from 'zod';
import { resources } from '../content/resources.js';

const contactSchema = z.object({
  fullName: z.string().trim().min(1).max(200),
  email: z.string().trim().email().max(254),
  subject: z.string().trim().min(1).max(300),
  message: z.string().trim().min(1).max(5000),
});

const partnershipSchema = z.object({
  fullName: z.string().trim().min(1).max(200),
  organization: z.string().trim().min(1).max(200),
  email: z.string().trim().email().max(254),
  organizationType: z.string().trim().min(1).max(100),
  partnershipInterest: z.string().trim().min(1).max(100),
  message: z.string().trim().min(1).max(5000),
});

const langSchema = z.enum(['en', 'ar']);

// Public, read-only content plus the two public forms. `limiter` throttles the forms.
export function createContentRouter({ query, limiter = (req, res, next) => next() }) {
  const router = Router();

  for (const [name, def] of Object.entries(resources)) {
    router.get(`/${name.replace('_', '-')}`, async (req, res, next) => {
      try {
        const { rows } = await query(`SELECT * FROM ${def.table} WHERE ${def.publicWhere} ORDER BY ${def.order}`);
        res.json(rows);
      } catch (err) {
        next(err);
      }
    });
  }

  // { section_name: content } for one language, used to override site copy.
  router.get('/content', async (req, res, next) => {
    const lang = langSchema.safeParse(req.query.lang ?? 'en');
    if (!lang.success) return res.status(400).json({ error: 'lang must be en or ar' });
    try {
      const { rows } = await query('SELECT section_name, content FROM website_content WHERE language = $1', [lang.data]);
      return res.json(Object.fromEntries(rows.map((r) => [r.section_name, r.content])));
    } catch (err) {
      return next(err);
    }
  });

  router.post('/contact', limiter, async (req, res, next) => {
    const parsed = contactSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Please check the form fields' });
    const d = parsed.data;
    try {
      await query('INSERT INTO contact_messages (full_name, email, subject, message) VALUES ($1, $2, $3, $4)', [d.fullName, d.email, d.subject, d.message]);
      return res.status(201).json({ ok: true });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/partnerships', limiter, async (req, res, next) => {
    const parsed = partnershipSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Please check the form fields' });
    const d = parsed.data;
    try {
      await query(
        'INSERT INTO partnership_inquiries (full_name, organization, email, organization_type, partnership_interest, message) VALUES ($1, $2, $3, $4, $5, $6)',
        [d.fullName, d.organization, d.email, d.organizationType, d.partnershipInterest, d.message]
      );
      return res.status(201).json({ ok: true });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
