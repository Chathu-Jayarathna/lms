import { z } from 'zod';

export const SEARCH_ENTITY_TYPES = [
  'ALL',
  'COURSE',
  'PROGRAMME',
  'MODULE',
  'LESSON',
  'MATERIAL',
  'ASSIGNMENT',
  'QUIZ',
  'ANNOUNCEMENT',
  'USER',
  'FEATURE',
] as const;

export type SearchEntityType = (typeof SEARCH_ENTITY_TYPES)[number];

export const globalSearchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(1, 'Search query must not be empty.')
    .max(200, 'Search query cannot exceed 200 characters.'),
  type: z.enum(SEARCH_ENTITY_TYPES).optional().default('ALL'),
  limit: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 24))
    .pipe(z.number().int().min(1).max(50)),
  ai: z
    .string()
    .optional()
    .transform((val) => val === 'true' || val === '1'),
});

export const searchSuggestQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(1, 'Search query must not be empty.')
    .max(120, 'Search query cannot exceed 120 characters.'),
  limit: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 8))
    .pipe(z.number().int().min(1).max(12)),
});
