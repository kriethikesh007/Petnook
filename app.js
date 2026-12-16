const express = require("express");
const helmet = require("helmet");

//Import the authRouter
const authRouter = require("./Routes/authRouter");

//Create an instance of express
const app = express();

//applying Middleware,security
app.use(express.json());
app.use(helmet());

//Using the authRouter
app.use("/api/auth", authRouter);

module.exports = app;