const express = require("express");
const helmet = require("helmet");

//Import the authRouter
const authRouter = require("./Routes/authRouter");

//Import the userRouter
const userRouter = require("./Routes/userRouter");

//Create an instance of express
const app = express();

//applying Middleware,security
app.use(express.json());
app.use(helmet());

//Using the authRouter
app.use("/api/auth", authRouter);

//Using the userRouter
app.use("/api/users",userRouter);

module.exports = app;