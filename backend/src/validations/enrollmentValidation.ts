import { z } from 'zod';

export const adminEnrollSchema = z.object({
  userId: z.string().uuid('userId must be a valid UUID').optional(),
});
