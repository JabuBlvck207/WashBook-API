
const express = require("express");
const cors = require("cors");

const healthRoutes = require("./routes/health.routes");
const servicesRoutes = require("./routes/services.routes");
const availabilityRoutes = require("./routes/availability.routes");
const bookingsRoutes = require("./routes/bookings.routes");

// ================================
// Database Initialization
// ================================

require("./database/init");

// ================================
// Initialize Express
// ================================

const app = express();

// ================================
// Middleware
// ================================

// Allow requests from different origins
app.use(cors());

// Allow the API to receive JSON request bodies
app.use(express.json());

// ================================
// API Routes
// ================================

app.use("/api/health", healthRoutes);
app.use("/api/services", servicesRoutes);
app.use("/api/availability", availabilityRoutes);
app.use("/api/bookings", bookingsRoutes);

// ================================
// Root Endpoint
// ================================

app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Welcome to WashBook API",
        version: "1.0.0"
    });
});

// ================================
// 404 Error Handler
// ================================

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "Endpoint not found"
    });
});

// ================================
// Export Application
// ================================

module.exports = app;
