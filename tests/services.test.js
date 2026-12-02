const request = require("supertest");
const app = require("../src/app");

describe("WashBook API - Services Endpoint", () => {

    test("GET /api/services should return all available services", async () => {
        const response = await request(app)
            .get("/api/services");

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.count).toBe(3);
        expect(response.body.data).toHaveLength(3);
    });

    test("Services should have the correct prices", async () => {
        const response = await request(app)
            .get("/api/services");

        expect(response.body.data).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    id: "basic",
                    price: 80
                }),
                expect.objectContaining({
                    id: "wash-vacuum",
                    price: 120
                }),
                expect.objectContaining({
                    id: "premium",
                    price: 180
                })
            ])
        );
    });

});