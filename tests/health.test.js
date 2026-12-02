const request = require("supertest");
const app = require("../src/app");

describe("WashBook API - Health Endpoint", () => {
    test("GET /api/health should return a successful response", async () => {
        const response = await request(app)
            .get("/api/health");

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
    });
});