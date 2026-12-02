const db = require("./db");

// Create bookings table
db.exec(`
    CREATE TABLE IF NOT EXISTS bookings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        bookingReference TEXT NOT NULL UNIQUE,
        customerName TEXT NOT NULL,
        customerPhone TEXT NOT NULL,
        serviceId TEXT NOT NULL,
        serviceName TEXT NOT NULL,
        durationMinutes INTEGER NOT NULL,
        price INTEGER NOT NULL,
        bookingDate TEXT NOT NULL,
        startTime TEXT NOT NULL,
        endTime TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'confirmed',
        createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
`);

console.log("WashBook database tables initialized successfully.");