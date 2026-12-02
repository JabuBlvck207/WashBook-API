const request = require("supertest");
const app = require("../src/app");

describe("WashBook API - Availability Endpoint", () => {

    test("Should return available slots for a valid date and service", async () => {
        const response = await request(app)
            .get("/api/availability")
            .query({
                date: "2026-12-05",
                serviceId: "basic"
            });

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.slots).toContain("08:00");
        expect(response.body.slots).toContain("16:30");
    });

    test("Should reject a request without a date", async () => {
        const response = await request(app)
            .get("/api/availability")
            .query({
                serviceId: "basic"
            });

        expect(response.statusCode).toBe(400);
        expect(response.body.success).toBe(false);
    });

    test("Should reject an invalid service ID", async () => {
        const response = await request(app)
            .get("/api/availability")
            .query({
                date: "2026-12-05",
                serviceId: "gold-wash"
            });

        expect(response.statusCode).toBe(404);
        expect(response.body.success).toBe(false);
    });

    test("Should return no available slots on Sunday", async () => {
        const response = await request(app)
            .get("/api/availability")
            .query({
                date: "2026-12-06",
                serviceId: "basic"
            });

        expect(response.statusCode).toBe(200);
        expect(response.body.slots).toHaveLength(0);
    });

});