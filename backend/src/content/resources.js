import { z } from 'zod';

// Describes each editable table: which columns the API may read/write and how to validate them.
// Column and table names come from this file only, never from the request, so building SQL from
// them is safe. Values always go through $n parameters.

const text = (max = 500, { required = false } = {}) => {
  const base = z.string().trim().max(max);
  return required ? base.min(1) : base.nullable().optional().transform((v) => (v === '' ? null : v));
};
const longText = (required = false) => text(20000, { required });
const optionalUrl = () =>
  z
    .string()
    .trim()
    .max(2000)
    .refine((v) => v === '' || /^https?:\/\//i.test(v), 'Must start with http:// or https://')
    .nullable()
    .optional()
    .transform((v) => (v === '' ? null : v));
const optionalDate = () =>
  z
    .string()
    .trim()
    .refine((v) => v === '' || !Number.isNaN(Date.parse(v)), 'Invalid date')
    .nullable()
    .optional()
    .transform((v) => (v === '' ? null : v));

export const resources = {
  programs: {
    table: 'programs',
    publicWhere: 'is_published = true',
    order: 'created_at DESC',
    fields: {
      title: text(300, { required: true }),
      title_ar: text(300),
      slug: z.string().trim().min(1).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Lowercase letters, numbers and dashes only'),
      short_description: longText(),
      short_description_ar: longText(),
      full_description: longText(),
      full_description_ar: longText(),
      objectives: longText(),
      eligibility: longText(),
      duration: text(200),
      category: text(120),
      cover_image: optionalUrl(),
      target_audience: text(300),
      start_date: optionalDate(),
      end_date: optionalDate(),
      registration_deadline: optionalDate(),
      registration_url: optionalUrl(),
      status: z.enum(['coming_soon', 'open', 'ongoing', 'closed', 'completed', 'postponed']),
      is_published: z.boolean(),
    },
    required: ['title', 'slug'],
  },
  activities: {
    table: 'activities',
    publicWhere: "status = 'published'",
    order: 'created_at DESC',
    fields: {
      title: text(300, { required: true }),
      title_ar: text(300),
      description: longText(),
      description_ar: longText(),
      category: text(120),
      image: optionalUrl(),
      program_id: z.number().int().positive().nullable().optional(),
      status: z.enum(['draft', 'published']),
    },
    required: ['title'],
  },
  announcements: {
    table: 'announcements',
    publicWhere: "status = 'published'",
    order: 'publication_date DESC',
    fields: {
      title: text(300, { required: true }),
      title_ar: text(300),
      content: longText(),
      content_ar: longText(),
      publication_date: optionalDate(),
      cover_image: optionalUrl(),
      program_id: z.number().int().positive().nullable().optional(),
      status: z.enum(['draft', 'published']),
    },
    required: ['title'],
    // NOT NULL DEFAULT now(): a null from the form must not override the default.
    defaultsOnNull: ['publication_date'],
  },
  opportunities: {
    table: 'opportunities',
    publicWhere: "status = 'open'",
    order: 'deadline ASC NULLS LAST, created_at DESC',
    fields: {
      title: text(300, { required: true }),
      title_ar: text(300),
      description: longText(),
      description_ar: longText(),
      category: text(120),
      deadline: optionalDate(),
      external_url: optionalUrl(),
      status: z.enum(['draft', 'open', 'closed', 'expired']),
    },
    required: ['title'],
  },
  statistics: {
    table: 'statistics',
    publicWhere: 'true',
    order: 'display_order ASC, id ASC',
    fields: {
      name: text(200, { required: true }),
      name_ar: text(200),
      value: text(100, { required: true }),
      description: text(500),
      display_order: z.number().int().min(0).max(100000),
    },
    required: ['name', 'value'],
  },
  social_links: {
    table: 'social_links',
    publicWhere: 'is_visible = true',
    order: 'id ASC',
    fields: {
      platform: text(60, { required: true }),
      url: z.string().trim().max(2000).regex(/^https?:\/\//i, 'Must start with http:// or https://'),
      is_visible: z.boolean(),
    },
    required: ['platform', 'url'],
  },
};

export function validateCreate(def, body) {
  const shape = {};
  for (const [name, schema] of Object.entries(def.fields)) {
    shape[name] = def.required.includes(name) ? schema : schema.optional();
  }
  return z.object(shape).strict().safeParse(body ?? {});
}

export function validateUpdate(def, body) {
  const shape = {};
  for (const [name, schema] of Object.entries(def.fields)) shape[name] = schema.optional();
  const result = z.object(shape).strict().safeParse(body ?? {});
  if (result.success && Object.keys(result.data).filter((k) => result.data[k] !== undefined).length === 0) {
    return { success: false, error: { issues: [{ message: 'No fields to update' }] } };
  }
  return result;
}

export const issuesToMessage = (error) =>
  error.issues.map((i) => (i.path?.length ? `${i.path.join('.')}: ${i.message}` : i.message)).join('; ');
