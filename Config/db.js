const mongoose = require('mongoose');
require("dotenv").config();


const connectDB = async () => {
    try {
        let connection = await mongoose.connect(process.env.MONGO_URL);
        console.log("DB connected sucessfully");
    }
    catch (error) {
        console.log({ "Message": error.Message });
    }
}

module.exports = connectDB;