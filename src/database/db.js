
const Database = require("better-sqlite3");
const path = require("path");

// Use an isolated in-memory database during automated tests
const dbPath =
    process.env.NODE_ENV === "test"
        ? ":memory:"
        : process.env.DB_PATH || path.join(__dirname, "washbook.db");

// Create or connect to the database
const db = new Database(dbPath);

// Enable foreign key support
db.pragma("foreign_keys = ON");

// Improve database performance
db.pragma("journal_mode = WAL");

console.log(
    process.env.NODE_ENV === "test"
        ? "WashBook test database connected."
        : "WashBook database connected successfully."
);

module.exports = db;
