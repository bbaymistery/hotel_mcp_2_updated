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

  describe('listBookings id tiebreaker for equal created_at', () => {
    // Insertion order differs from id order, so [c, b, a] can only come from the id tiebreaker,
    // not from insertion (heap) order or its reverse
    const tieIds = ['bkg_tiebreak_b', 'bkg_tiebreak_c', 'bkg_tiebreak_a'] as const;

    // Inserted directly: through the API two bookings never share a created_at
    async function insertTiedBookings(): Promise<void> {
      // Slightly in the future so these rows are the newest in the DB. Not far in the future:
      // if a run dies before cleanup, leftover rows stop being "newest" within minutes
      const sharedCreatedAt = new Date(Date.now() + 10 * 60 * 1000);
      const customer = await prisma.customer.upsert({
        where: { email: 'query.tester@example.com' },
        update: {},
        create: { id: 'cus_tiebreak', name: 'Query Tester', email: 'query.tester@example.com' },
      });
      for (const [i, id] of tieIds.entries()) {
        const day = 2 + i * 3;
        await prisma.booking.create({
          data: {
            id,
            room_id: 'room_deluxe_101',
            customer_id: customer.id,
            check_in: new Date(`2030-03-${String(day).padStart(2, '0')}T00:00:00.000Z`),
            check_out: new Date(`2030-03-${String(day + 2).padStart(2, '0')}T00:00:00.000Z`),
            guests: 1,
            total_price_cents: 10000,
            created_at: sharedCreatedAt,
          },
        });
      }
    }

    it('orders bookings with the same created_at by id desc', async () => {
      await insertTiedBookings();

      const { bookings } = await bookingService.listBookings({ limit: 3, offset: 0 });

      expect(bookings.map((b) => b.id)).toEqual(['bkg_tiebreak_c', 'bkg_tiebreak_b', 'bkg_tiebreak_a']);
    });

    it('keeps pages stable across offsets when created_at ties', async () => {
      await insertTiedBookings();

      const page1 = await bookingService.listBookings({ limit: 2, offset: 0 });
      const page2 = await bookingService.listBookings({ limit: 2, offset: 2 });
      const page1Ids = page1.bookings.map((b) => b.id);
      const page2Ids = page2.bookings.map((b) => b.id);

      expect(page1Ids).toEqual(['bkg_tiebreak_c', 'bkg_tiebreak_b']);
      expect(page2Ids[0]).toBe('bkg_tiebreak_a');
      expect(page1Ids.filter((id) => page2Ids.includes(id))).toEqual([]);
    });
  });
});
