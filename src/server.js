require("dotenv").config();

// Import application
const app = require("./app");

// Define port
const PORT = process.env.PORT || 3000;

// Start server
app.listen(PORT, () => {
    console.log(`====================================`);
    console.log(`WashBook API is running`);
    console.log(`Server: http://localhost:${PORT}`);
    console.log(`Health: http://localhost:${PORT}/api/health`);
    console.log(`====================================`);
});