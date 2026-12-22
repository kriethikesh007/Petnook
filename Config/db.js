const mongoose = require('mongoose');
require("dotenv").config();


const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URL);

        console.log("DB connected successfully");
    }
    catch (error) {
        console.log("Database connection failed:", error.message);
        throw error;
    }
}

module.exports = connectDB;