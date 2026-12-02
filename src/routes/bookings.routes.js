
const express = require("express");
const crypto = require("crypto");
const db = require("../database/db");

const router = express.Router();

// Available car wash services
const services = [
    { id: "basic", name: "Basic Wash", durationMinutes: 30, price: 80 },
    { id: "wash-vacuum", name: "Wash & Vacuum", durationMinutes: 45, price: 120 },
    { id: "premium", name: "Premium Wash", durationMinutes: 60, price: 180 }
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

function generateBookingReference() {
    return `WB-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}

function timeToMinutes(time) {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
}

// Validate date format and calendar date
function isValidDate(date) {
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return false;
    }

    const parsedDate = new Date(`${date}T00:00:00Z`);

    return (
        !Number.isNaN(parsedDate.getTime()) &&
        parsedDate.toISOString().slice(0, 10) === date
    );
}

// ======================================
// GET ALL BOOKINGS
// GET /api/bookings
// GET /api/bookings?date=2026-12-03
// ======================================

router.get("/", (req, res) => {
    try {
        const { date } = req.query;

        if (date && !isValidDate(date)) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid date using YYYY-MM-DD format."
            });
        }

        let bookings;

        if (date) {
            bookings = db.prepare(`
                SELECT *
                FROM bookings
                WHERE bookingDate = ?
                ORDER BY startTime ASC
            `).all(date);
        } else {
            bookings = db.prepare(`
                SELECT *
                FROM bookings
                ORDER BY bookingDate ASC, startTime ASC
            `).all();
        }

        return res.status(200).json({
            success: true,
            count: bookings.length,
            data: bookings
        });

    } catch (error) {
        console.error("Get bookings error:", error);

        return res.status(500).json({
            success: false,
            message: "An error occurred while retrieving bookings."
        });
    }
});

// ======================================
// GET BOOKING BY ID
// GET /api/bookings/:id
// ======================================

router.get("/:id", (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isSafeInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid booking ID."
            });
        }

        const booking = db.prepare(`
            SELECT *
            FROM bookings
            WHERE id = ?
        `).get(id);

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found."
            });
        }

        return res.status(200).json({
            success: true,
            data: booking
        });

    } catch (error) {
        console.error("Get booking by ID error:", error);

        return res.status(500).json({
            success: false,
            message: "An error occurred while retrieving the booking."
        });
    }
});

// ======================================
// CREATE A BOOKING
// POST /api/bookings
// ======================================

router.post("/", (req, res) => {
    try {
        const {
            customerName,
            customerPhone,
            serviceId,
            bookingDate,
            startTime
        } = req.body;

        // Validate required fields
        if (
            !customerName ||
            !customerPhone ||
            !serviceId ||
            !bookingDate ||
            !startTime
        ) {
            return res.status(400).json({
                success: false,
                message: "All fields are required."
            });
        }

        // Validate customer details
        if (
            typeof customerName !== "string" ||
            customerName.trim().length < 2 ||
            typeof customerPhone !== "string" ||
            !/^[0-9+\-\s()]{7,20}$/.test(customerPhone.trim())
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid customer name and phone number."
            });
        }

        // Validate date
        if (!isValidDate(bookingDate)) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid booking date using YYYY-MM-DD format."
            });
        }

        // Only allow future dates or today's date
        if (bookingDate < getSouthAfricanDate()) {
            return res.status(400).json({
                success: false,
                message: "Bookings cannot be made for past dates."
            });
        }

        const parsedDate = new Date(`${bookingDate}T00:00:00Z`);

        // Reject Sundays
        if (parsedDate.getUTCDay() === 0) {
            return res.status(400).json({
                success: false,
                message: "We are closed on Sundays."
            });
        }

        // Validate start time
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) {
            return res.status(400).json({
                success: false,
                message: "Start time must use HH:MM format."
            });
        }

        const service = services.find(item => item.id === serviceId);

        if (!service) {
            return res.status(404).json({
                success: false,
                message: "Service not found."
            });
        }

        const startMinutes = timeToMinutes(startTime);
        const endMinutes = startMinutes + service.durationMinutes;

        // Enforce opening hours and 30-minute intervals
        if (
            startMinutes < OPENING_MINUTES ||
            startMinutes % SLOT_INTERVAL_MINUTES !== 0 ||
            endMinutes > CLOSING_MINUTES
        ) {
            return res.status(400).json({
                success: false,
                message: "Selected time is outside our available booking hours."
            });
        }

        // Prevent bookings at times that have already passed today
        if (bookingDate === getSouthAfricanDate()) {
            const currentTime = new Intl.DateTimeFormat("en-GB", {
                timeZone: "Africa/Johannesburg",
                hour: "2-digit",
                minute: "2-digit",
                hourCycle: "h23"
            }).format(new Date());

            if (startMinutes <= timeToMinutes(currentTime)) {
                return res.status(400).json({
                    success: false,
                    message: "This booking time has already passed."
                });
            }
        }

        const endHours = String(Math.floor(endMinutes / 60)).padStart(2, "0");
        const endMins = String(endMinutes % 60).padStart(2, "0");
        const endTime = `${endHours}:${endMins}`;

        // Check for overlapping confirmed bookings
        const conflict = db.prepare(`
            SELECT id FROM bookings
            WHERE bookingDate = ?
            AND status = 'confirmed'
            AND startTime < ?
            AND endTime > ?
        `).get(bookingDate, endTime, startTime);

        if (conflict) {
            return res.status(409).json({
                success: false,
                message: "This time slot is already booked. Please choose another time."
            });
        }

        const bookingReference = generateBookingReference();

        // Save booking to SQLite
        const result = db.prepare(`
            INSERT INTO bookings (
                bookingReference,
                customerName,
                customerPhone,
                serviceId,
                serviceName,
                durationMinutes,
                price,
                bookingDate,
                startTime,
                endTime,
                status
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed')
        `).run(
            bookingReference,
            customerName.trim(),
            customerPhone.trim(),
            service.id,
            service.name,
            service.durationMinutes,
            service.price,
            bookingDate,
            startTime,
            endTime
        );

        return res.status(201).json({
            success: true,
            message: "Booking created successfully.",
            data: {
                id: result.lastInsertRowid,
                bookingReference,
                customerName: customerName.trim(),
                customerPhone: customerPhone.trim(),
                service: service.name,
                durationMinutes: service.durationMinutes,
                price: service.price,
                bookingDate,
                startTime,
                endTime,
                status: "confirmed"
            }
        });

    } catch (error) {
        console.error("Booking creation error:", error);

        return res.status(500).json({
            success: false,
            message: "An error occurred while creating your booking."
        });
    }
});

// ======================================
// RESCHEDULE A BOOKING
// PATCH /api/bookings/:id/reschedule
// ======================================

router.patch("/:id/reschedule", (req, res) => {
    try {
        const id = Number(req.params.id);
        const { bookingDate, startTime } = req.body;

        // Validate booking ID
        if (!Number.isSafeInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid booking ID."
            });
        }

        // Check whether booking exists
        const booking = db.prepare(`
            SELECT *
            FROM bookings
            WHERE id = ?
        `).get(id);

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found."
            });
        }

        // Prevent rescheduling cancelled bookings
        if (booking.status === "cancelled") {
            return res.status(400).json({
                success: false,
                message: "Cancelled bookings cannot be rescheduled."
            });
        }

        // Validate required fields
        if (!bookingDate || !startTime) {
            return res.status(400).json({
                success: false,
                message: "New booking date and start time are required."
            });
        }

        // Validate date
        if (!isValidDate(bookingDate)) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid booking date using YYYY-MM-DD format."
            });
        }

        // Prevent rescheduling to past dates
        if (bookingDate < getSouthAfricanDate()) {
            return res.status(400).json({
                success: false,
                message: "Bookings cannot be rescheduled to past dates."
            });
        }

        const parsedDate = new Date(`${bookingDate}T00:00:00Z`);

        // Reject Sundays
        if (parsedDate.getUTCDay() === 0) {
            return res.status(400).json({
                success: false,
                message: "We are closed on Sundays."
            });
        }

        // Validate start time
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) {
            return res.status(400).json({
                success: false,
                message: "Start time must use HH:MM format."
            });
        }

        // Retrieve the original service
        const service = services.find(item => item.id === booking.serviceId);

        if (!service) {
            return res.status(404).json({
                success: false,
                message: "The service associated with this booking could not be found."
            });
        }

        const startMinutes = timeToMinutes(startTime);
        const endMinutes = startMinutes + service.durationMinutes;

        // Enforce opening hours and 30-minute intervals
        if (
            startMinutes < OPENING_MINUTES ||
            startMinutes % SLOT_INTERVAL_MINUTES !== 0 ||
            endMinutes > CLOSING_MINUTES
        ) {
            return res.status(400).json({
                success: false,
                message: "Selected time is outside our available booking hours."
            });
        }

        // Prevent rescheduling to a time that has already passed today
        if (bookingDate === getSouthAfricanDate()) {
            const currentTime = new Intl.DateTimeFormat("en-GB", {
                timeZone: "Africa/Johannesburg",
                hour: "2-digit",
                minute: "2-digit",
                hourCycle: "h23"
            }).format(new Date());

            if (startMinutes <= timeToMinutes(currentTime)) {
                return res.status(400).json({
                    success: false,
                    message: "This booking time has already passed."
                });
            }
        }

        const endHours = String(Math.floor(endMinutes / 60)).padStart(2, "0");
        const endMins = String(endMinutes % 60).padStart(2, "0");
        const endTime = `${endHours}:${endMins}`;

        // Check for conflicts, excluding the current booking
        const conflict = db.prepare(`
            SELECT id
            FROM bookings
            WHERE bookingDate = ?
            AND status = 'confirmed'
            AND id != ?
            AND startTime < ?
            AND endTime > ?
        `).get(bookingDate, id, endTime, startTime);

        if (conflict) {
            return res.status(409).json({
                success: false,
                message: "This time slot is already booked. Please choose another time."
            });
        }

        // Update the existing booking
        db.prepare(`
            UPDATE bookings
            SET bookingDate = ?,
                startTime = ?,
                endTime = ?
            WHERE id = ?
        `).run(bookingDate, startTime, endTime, id);

        return res.status(200).json({
            success: true,
            message: "Booking rescheduled successfully.",
            data: {
                id: booking.id,
                bookingReference: booking.bookingReference,
                service: service.name,
                bookingDate,
                startTime,
                endTime,
                status: "confirmed"
            }
        });

    } catch (error) {
        console.error("Booking rescheduling error:", error);

        return res.status(500).json({
            success: false,
            message: "An error occurred while rescheduling the booking."
        });
    }
});

// ======================================
// CANCEL A BOOKING
// PATCH /api/bookings/:id/cancel
// ======================================

router.patch("/:id/cancel", (req, res) => {
    try {
        const id = Number(req.params.id);

        // Validate booking ID
        if (!Number.isSafeInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid booking ID."
            });
        }

        // Check whether booking exists
        const booking = db.prepare(`
            SELECT *
            FROM bookings
            WHERE id = ?
        `).get(id);

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found."
            });
        }

        // Prevent cancelling an already cancelled booking
        if (booking.status === "cancelled") {
            return res.status(400).json({
                success: false,
                message: "This booking has already been cancelled."
            });
        }

        // Update booking status
        db.prepare(`
            UPDATE bookings
            SET status = 'cancelled'
            WHERE id = ?
        `).run(id);

        return res.status(200).json({
            success: true,
            message: "Booking cancelled successfully.",
            data: {
                id: booking.id,
                bookingReference: booking.bookingReference,
                status: "cancelled"
            }
        });

    } catch (error) {
        console.error("Booking cancellation error:", error);

        return res.status(500).json({
            success: false,
            message: "An error occurred while cancelling the booking."
        });
    }
});

module.exports = router;
