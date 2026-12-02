const Database = require("better-sqlite3");
const path = require("path");

// Store the database in the project folder
const dbPath = path.join(__dirname, "washbook.db");

// Create or connect to the database
const db = new Database(dbPath);

// Enable foreign key support
db.pragma("foreign_keys = ON");

// Improve database performance
db.pragma("journal_mode = WAL");

console.log("WashBook database connected successfully.");

module.exports = db;