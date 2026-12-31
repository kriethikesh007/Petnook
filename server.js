require("dotenv").config();

const mongoose = require("mongoose");
const app = require("./app");
const connectDB = require("./Config/db");

const REQUIRED_PROD_ENV = ["MONGO_URL", "JWT_CODE", "IMAGEKIT_PRIVATE_KEY"];

const validateEnvironment = () => {
    const missing = REQUIRED_PROD_ENV.filter((key) => !process.env[key] || !String(process.env[key]).trim());
    if (process.env.NODE_ENV === "production" && missing.length > 0) {
        console.error(`Missing required production environment variables: ${missing.join(", ")}`);
        process.exit(1);
    }
    if (process.env.NODE_ENV === "production" && String(process.env.JWT_CODE || "").length < 32) {
        console.error("JWT_CODE must be at least 32 characters in production.");
        process.exit(1);
    }
};

const startServer = async () => {
    validateEnvironment();
    await connectDB();

    const port = Number(process.env.PORT) || 4000;
    const server = app.listen(port, () => {
        console.log(`Petnook server listening on port ${port} (${process.env.NODE_ENV || "development"})`);
    });

    const shutdown = (signal) => {
        console.log(`${signal} received. Shutting down gracefully...`);
        server.close(async () => {
            try {
                await mongoose.connection.close(false);
                console.log("MongoDB connection closed.");
                process.exit(0);
            } catch (err) {
                console.error("Error closing MongoDB connection:", err.message);
                process.exit(1);
            }
        });
        setTimeout(() => {
            console.error("Forced shutdown after timeout.");
            process.exit(1);
        }, 10000).unref();
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
};

startServer().catch((error) => {
    console.error("Server startup failed:", error.message);
    process.exit(1);
});
