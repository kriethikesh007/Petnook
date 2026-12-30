require("dotenv").config();

const app = require("./app");
const connectDB = require("./Config/db");

const startServer = async () => {
    try {
        await connectDB();
        app.listen(process.env.PORT || 4000, () => {
            console.log(`Server is running on port ${process.env.PORT || 4000}`)
        })
    }
    catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

startServer().catch((error) => {
    console.error("Server startup failed:", error.message);
    process.exit(1);
});