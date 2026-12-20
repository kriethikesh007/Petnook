const express = require("express");
const helmet = require("helmet");

//Import the authRouter
const authRouter = require("./Routes/authRouter");

//Import the userRouter
const userRouter = require("./Routes/userRouter");

//Importing the petRouter
const petRouter = require("./Routes/petRouter");

//Create an instance of express
const app = express();

//applying Middleware,security
app.use(express.json());
app.use(helmet());
app.use("/uploads",express.static("uploads"));

//Using the authRouter
app.use("/api/auth", authRouter);

//Using the userRouter
app.use("/api/users", userRouter);

//Using the petRouter
app.use("/api/pets", petRouter);

module.exports = app;