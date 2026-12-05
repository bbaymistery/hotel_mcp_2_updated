import { z } from 'zod';
import { StrictCalendarDateSchema } from './date.schema.js';

export const BookRoomInputShape = {
  room_id: z.string({ required_error: 'Room ID is required' }).min(1, 'Room ID is required').trim(),
  customer_name: z
    .string({ required_error: 'Customer name is required' })
    .min(2, 'Name must be at least 2 characters')
    .max(100)
    .trim(),
  customer_email: z
    .string({ required_error: 'Customer email is required' })
    .email('Invalid email address format')
    .trim()
    .toLowerCase(),
  check_in: StrictCalendarDateSchema,
  check_out: StrictCalendarDateSchema,
  guests: z
    .number({ required_error: 'Guest count is required' })
    .int('Guest count must be an integer')
    .positive('Guest count must be at least 1')
    .max(10),
  idempotency_key: z.string().min(1).max(64).optional()
};

export const BookRoomInputSchema = z
  .object(BookRoomInputShape)
  .refine((data) => data.check_in < data.check_out, {
    message: 'check_out must be strictly after check_in (minimum stay is 1 night)',
    path: ['check_out']
  });

export type BookRoomInput = z.infer<typeof BookRoomInputSchema>;

export const ListBookingsQuerySchema = z.object({
  limit: z.coerce
    .number({ invalid_type_error: 'limit must be a number' })
    .int('limit must be an integer')
    .min(1, 'limit must be at least 1')
    .max(100, 'limit must be at most 100')
    .default(20),
  offset: z.coerce
    .number({ invalid_type_error: 'offset must be a number' })
    .int('offset must be an integer')
    .min(0, 'offset must be at least 0')
    .max(1_000_000, 'offset must be at most 1000000')
    .default(0)
});

export type ListBookingsQuery = z.infer<typeof ListBookingsQuerySchema>;
