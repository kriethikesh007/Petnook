const app = require("./app");
const connectDB = require("./Config/db");
require("dotenv").config();

const startServer = async() => {
    await connectDB();
    app.listen(process.env.port || 1234, () => {
        console.log(`Server is running on port ${process.env.port || 1234}`)
    })
}

startServer();