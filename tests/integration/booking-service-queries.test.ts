import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { getPrismaClient, disconnectPrisma } from '../../src/db/prisma.js';
import { seedNeonRooms } from '../../prisma/seed.js';
import { BookingService } from '../../src/services/booking.service.js';
import { WebhookService } from '../../src/services/webhook.service.js';
import { SimulatedWebhookReceiver } from '../../src/webhooks/simulated-receiver.js';

describe('BookingService list/get queries', () => {
  const prisma = getPrismaClient();
  let bookingService: BookingService;

  const dateRange = {
    check_in: { gte: new Date('2030-03-01T00:00:00.000Z') },
    check_out: { lte: new Date('2030-03-31T00:00:00.000Z') },
  };

  beforeAll(async () => {
    await seedNeonRooms(prisma);
  });

  afterAll(async () => {
    await disconnectPrisma();
  });

  beforeEach(async () => {
    const webhookService = new WebhookService(prisma, new SimulatedWebhookReceiver());
    bookingService = new BookingService(prisma, webhookService);
    await prisma.booking.deleteMany({ where: dateRange });
  });

  afterEach(async () => {
    await prisma.booking.deleteMany({ where: dateRange });
  });

  async function createBookings(count: number): Promise<string[]> {
    const ids: string[] = [];
    for (let i = 0; i < count; i++) {
      const day = String(2 + i * 3).padStart(2, '0');
      const out = String(4 + i * 3).padStart(2, '0');
      const result = await bookingService.bookRoom({
        room_id: 'room_deluxe_101',
        customer_name: 'Query Tester',
        customer_email: 'query.tester@example.com',
        check_in: `2030-03-${day}`,
        check_out: `2030-03-${out}`,
        guests: 1,
      });
      ids.push(result.booking_id);
    }
    return ids;
  }

  it('listBookings returns at most `limit` bookings, newest first, with DB-wide total', async () => {
    const ids = await createBookings(3);
    const dbTotal = await prisma.booking.count();

    const { total, bookings } = await bookingService.listBookings({ limit: 2, offset: 0 });

    expect(total).toBe(dbTotal);
    expect(bookings).toHaveLength(2);
    // The bookings just created are the newest in the DB, so the first page is the last two, newest first
    expect(bookings.map((b) => b.id)).toEqual([ids[2], ids[1]]);
    for (let i = 1; i < bookings.length; i++) {
      expect(bookings[i - 1]!.created_at.getTime()).toBeGreaterThanOrEqual(
        bookings[i]!.created_at.getTime()
      );
    }
  });

  it('listBookings returns an empty page and unchanged total for an offset past the end', async () => {
    await createBookings(1);
    const dbTotal = await prisma.booking.count();

    const { total, bookings } = await bookingService.listBookings({ limit: 10, offset: dbTotal + 5 });

    expect(bookings).toEqual([]);
    expect(total).toBe(dbTotal);
  });

  it('getBookingById returns the booking with room and customer included', async () => {
    const [id] = await createBookings(1);

    const booking = await bookingService.getBookingById(id!);

    expect(booking).not.toBeNull();
    expect(booking?.id).toBe(id);
    expect(booking?.room.id).toBe('room_deluxe_101');
    expect(booking?.customer.email).toBe('query.tester@example.com');
  });

  it('getBookingById returns null for an unknown id', async () => {
    const booking = await bookingService.getBookingById('bkg_does_not_exist');

    expect(booking).toBeNull();
  });
});
