
require("dotenv").config();

// Import application
const app = require("./app");

// Define port
const PORT = process.env.PORT || 3000;

// Start server
app.listen(PORT, "0.0.0.0", () => {
    console.log("====================================");
    console.log("WashBook API is running");
    console.log(`Server listening on port ${PORT}`);
    console.log("Health endpoint: /api/health");
    console.log("====================================");
});
