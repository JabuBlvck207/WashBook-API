
const express = require("express");
const db = require("../database/db");

const router = express.Router();

const services = [
    {
        id: "basic",
        name: "Basic Wash",
        durationMinutes: 30,
        price: 80
    },
    {
        id: "wash-vacuum",
        name: "Wash & Vacuum",
        durationMinutes: 45,
        price: 120
    },
    {
        id: "premium",
        name: "Premium Wash",
        durationMinutes: 60,
        price: 180
    }
];

const OPENING_MINUTES = 8 * 60;
const CLOSING_MINUTES = 17 * 60;
const SLOT_INTERVAL_MINUTES = 30;

function getSouthAfricanDate() {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Johannesburg",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date());
}

function formatTime(totalMinutes) {
    const hours = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
    const minutes = String(totalMinutes % 60).padStart(2, "0");

    return `${hours}:${minutes}`;
}

router.get("/", (req, res) => {
    const { date, serviceId } = req.query;

    if (!date || !serviceId) {
        return res.status(400).json({
            success: false,
            message: "Both date and serviceId are required."
        });
    }

    // Validate YYYY-MM-DD and ensure it is a real calendar date
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return res.status(400).json({
            success: false,
            message: "Date must use YYYY-MM-DD format."
        });
    }

    const parsedDate = new Date(`${date}T00:00:00Z`);

    if (
        Number.isNaN(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== date
    ) {
        return res.status(400).json({
            success: false,
            message: "Please provide a valid calendar date."
        });
    }

    if (date < getSouthAfricanDate()) {
        return res.status(400).json({
            success: false,
            message: "Availability cannot be checked for a past date."
        });
    }

    // Sunday is closed
    if (parsedDate.getUTCDay() === 0) {
        return res.status(200).json({
            success: true,
            date,
            serviceId,
            slots: []
        });
    }

    const service = services.find((item) => item.id === serviceId);

    if (!service) {
        return res.status(404).json({
            success: false,
            message: "Service not found."
        });
    }

    // Retrieve all confirmed bookings for the selected date
    const existingBookings = db.prepare(`
        SELECT startTime, endTime
        FROM bookings
        WHERE bookingDate = ?
        AND status = 'confirmed'
    `).all(date);

    const slots = [];

    for (
        let startMinutes = OPENING_MINUTES;
        startMinutes + service.durationMinutes <= CLOSING_MINUTES;
        startMinutes += SLOT_INTERVAL_MINUTES
    ) {
        const startTime = formatTime(startMinutes);
        const endTime = formatTime(
            startMinutes + service.durationMinutes
        );

        // Check whether this slot overlaps an existing booking
        const isBooked = existingBookings.some((booking) => {
            return (
                booking.startTime < endTime &&
                booking.endTime > startTime
            );
        });

        // Only return slots that are not already occupied
        if (!isBooked) {
            slots.push(startTime);
        }
    }

    return res.status(200).json({
        success: true,
        date,
        service: {
            id: service.id,
            name: service.name,
            durationMinutes: service.durationMinutes,
            price: service.price
        },
        slots
    });
});

module.exports = router;
