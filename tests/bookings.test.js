
const request = require("supertest");
const app = require("../src/app");
const db = require("../src/database/db");

// Generate a future business date dynamically
function getFutureBusinessDate() {
    const date = new Date();

    date.setUTCHours(12, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() + 7);

    // Skip Sundays
    while (date.getUTCDay() === 0) {
        date.setUTCDate(date.getUTCDate() + 1);
    }

    return date.toISOString().slice(0, 10);
}

const bookingDate = getFutureBusinessDate();

// Default valid booking details
function validBooking(overrides = {}) {
    return {
        customerName: "Test Customer",
        customerPhone: "0821234567",
        serviceId: "basic",
        bookingDate,
        startTime: "08:00",
        ...overrides
    };
}

// Helper to create a booking
async function createBooking(overrides = {}) {
    return request(app)
        .post("/api/bookings")
        .send(validBooking(overrides));
}

describe("WashBook API - Booking Management", () => {

    // Clear the test database before every test
    beforeEach(() => {
        db.prepare("DELETE FROM bookings").run();
    });

    test("Should successfully create a booking", async () => {
        const response = await createBooking();

        expect(response.statusCode).toBe(201);
        expect(response.body.success).toBe(true);
        expect(response.body.data.customerName).toBe("Test Customer");
        expect(response.body.data.service).toBe("Basic Wash");
        expect(response.body.data.startTime).toBe("08:00");
        expect(response.body.data.endTime).toBe("08:30");
        expect(response.body.data.status).toBe("confirmed");
        expect(response.body.data.bookingReference).toMatch(/^WB-/);
    });

    test("Should reject a booking with missing fields", async () => {
        const response = await request(app)
            .post("/api/bookings")
            .send({
                serviceId: "basic",
                bookingDate,
                startTime: "08:00"
            });

        expect(response.statusCode).toBe(400);
        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe("All fields are required.");
    });

    test("Should reject an invalid phone number", async () => {
        const response = await createBooking({
            customerPhone: "123"
        });

        expect(response.statusCode).toBe(400);
        expect(response.body.success).toBe(false);
    });

    test("Should reject an invalid service ID", async () => {
        const response = await createBooking({
            serviceId: "gold-wash"
        });

        expect(response.statusCode).toBe(404);
        expect(response.body.success).toBe(false);
        expect(response.body.message).toBe("Service not found.");
    });

    test("Should prevent overlapping bookings", async () => {
        const firstBooking = await createBooking();

        expect(firstBooking.statusCode).toBe(201);

        const secondBooking = await createBooking();

        expect(secondBooking.statusCode).toBe(409);
        expect(secondBooking.body.success).toBe(false);
        expect(secondBooking.body.message).toMatch(/already booked/i);
    });

    test("Should retrieve all bookings", async () => {
        await createBooking();

        const response = await request(app)
            .get("/api/bookings");

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.count).toBe(1);
        expect(response.body.data).toHaveLength(1);
    });

    test("Should retrieve a booking by ID", async () => {
        const created = await createBooking();
        const bookingId = created.body.data.id;

        const response = await request(app)
            .get(`/api/bookings/${bookingId}`);

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.id).toBe(bookingId);
    });

    test("Should cancel a booking and release its time slot", async () => {
        const created = await createBooking();
        const bookingId = created.body.data.id;

        const cancelResponse = await request(app)
            .patch(`/api/bookings/${bookingId}/cancel`);

        expect(cancelResponse.statusCode).toBe(200);
        expect(cancelResponse.body.success).toBe(true);
        expect(cancelResponse.body.data.status).toBe("cancelled");

        // Verify that the cancelled booking no longer blocks availability
        const availabilityResponse = await request(app)
            .get("/api/availability")
            .query({
                date: bookingDate,
                serviceId: "basic"
            });

        expect(availabilityResponse.statusCode).toBe(200);
        expect(availabilityResponse.body.slots).toContain("08:00");
    });

    test("Should reject rescheduling into an occupied time slot", async () => {
        const firstBooking = await createBooking({
            startTime: "08:00"
        });

        await createBooking({
            customerName: "Second Customer",
            startTime: "09:00"
        });

        const bookingId = firstBooking.body.data.id;

        const response = await request(app)
            .patch(`/api/bookings/${bookingId}/reschedule`)
            .send({
                bookingDate,
                startTime: "09:00"
            });

        expect(response.statusCode).toBe(409);
        expect(response.body.success).toBe(false);
        expect(response.body.message).toMatch(/already booked/i);
    });

    test("Should successfully reschedule a booking", async () => {
        const created = await createBooking();
        const bookingId = created.body.data.id;

        const response = await request(app)
            .patch(`/api/bookings/${bookingId}/reschedule`)
            .send({
                bookingDate,
                startTime: "10:00"
            });

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.startTime).toBe("10:00");
        expect(response.body.data.endTime).toBe("10:30");
        expect(response.body.data.status).toBe("confirmed");
    });

});
