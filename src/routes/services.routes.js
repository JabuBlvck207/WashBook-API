const express = require("express");

const router = express.Router();

const services = [
    {
        id: "basic",
        name: "Basic Wash",
        description: "Exterior car wash",
        durationMinutes: 30,
        price: 80
    },
    {
        id: "wash-vacuum",
        name: "Wash & Vacuum",
        description: "Exterior wash and interior vacuum",
        durationMinutes: 45,
        price: 120
    },
    {
        id: "premium",
        name: "Premium Wash",
        description: "Full premium car cleaning service",
        durationMinutes: 60,
        price: 180
    }
];

router.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        count: services.length,
        data: services
    });
});

module.exports = router;