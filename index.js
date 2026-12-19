// //Importing modules
// const express = require("express");
// const mongoose = require("mongoose");
// const jwt = require("jsonwebtoken");
// const bcrypt = require("bcrypt");
// const helmet = require("helmet");
// const userModel = require("./Model/userSchema");
// const petModel = require("./Model/petSchema");
// require("dotenv").config();

// //App initailization
// const app = express();
// app.use(helmet());
// app.use(express.json());

// //Register Endpoint for User
// app.post("/register", (req, res) => {
//     let user_cred = req.body;
//     try {
//         bcrypt.hash(user_cred.password, 10, async (error, hp) => {
//             if (!error) {
//                 user_cred.password = hp;
//                 let data = await userModel.create(user_cred)
//                     .then(() => {
//                         res.status(201).send({ "message": "User created" });
//                     })
//                     .catch((error) => {
//                         console.log(error);
//                     })
//             }
//         })
//     }
//     catch (error) {
//         console.log(error);
//     }
// })

// //Login Endpoint for User
// app.post("/login", async (req, res) => {
//     let user_cred = req.body;
//     try {
//         let data = await userModel.findOne({ email: user_cred.email })
//         if (data) {
//             bcrypt.compare(user_cred.password, data.password, (error, success) => {
//                 if (success) {
//                     jwt.sign(user_cred.email, process.env.JWT_CODE, (error, token) => {
//                         if (token) {
//                             res.send({ "Message": "User logined", "Token": token });
//                         }
//                         else {
//                             res.send({ "Message": "User login failed" });
//                         }
//                     })
//                 }
//                 else {
//                     res.send({ "Message": "login failed" })
//                 }
//             })
//         }
//         else {
//             res.send({ "Message": "User not found" })
//         }
//     }
//     catch (error) {
//         console.log(error);
//     }
// })

// //Get all users
// app.get("/users", async (req, res) => {
//     try {
//         let data = await userModel.find()
//         if (data) {
//             res.status(201).send(data);
//         } else {
//             res.send("No data");
//         }
//     }
//     catch (error) {
//         console.log(error);
//     }
// })

// //Insert an pet 
// app.post("/insert_pets", async (req, res) => {
//     let pet_data = req.body;
//     try {
//         let data = await petModel.create(pet_data)
//             .then(() => {
//                 res.status(201).send({ "message": "Pets created" });
//             })
//             .catch((error) => {
//                 console.log(error);
//             })
//     }
//     catch (error) {
//         console.log(error);
//         res.status(500).send({ "Message": "Data insert problem" });
//     }
// })

// //Browse all pets
// app.get("/view_pets", async (req, res) => {
//     try {
//         let data = await petModel.find();
//         if (data) {
//             res.status(201).send(data);
//         } else {
//             res.status(500).send({ "Message": "No data available" });
//         }
//     }
//     catch (error) {
//         console.log(error);
//         res.status(500).send({ "Message": "Data fetch problem" });
//     }
// })

// //Browse for particular pet species
// app.get("/view_pets/:species", async (req, res) => {
//     let species_type = req.params.species;
//     try {
//         let data = await petModel.find({ species: species_type });
//         if (data) {
//             res.status(201).send(data);
//         } else {
//             res.status(500).send({ "Message": "No data available" });
//         }
//     }
//     catch (error) {
//         console.log(error);
//         res.status(500).send({ "Message": "Data fetch problem" });
//     }
// })

// //Browse for particular species pet listingType
// app.get("/view_pets/:species/:listingType", async (req, res) => {
//     let species_type = req.params.species;
//     let listing = req.params.listingType;
//     try {
//         let data = await petModel.find({ listingType: listing, species: species_type });
//         if (data) {
//             res.status(201).send(data);
//         } else {
//             res.status(500).send({ "Message": "No data available" });
//         }
//     }
//     catch (error) {
//         console.log(error);
//         res.status(500).send({ "Message": "Data fetch problem" });
//     }
// })



// //MongoDB connection
// mongoose.connect(process.env.MONGO_URL)
//     .then(() => {
//         console.log("Database connected");
//     })
//     .catch((error) => {
//         console.log(error);
//     })

// //Assigning Server
// app.listen(process.env.port, () => {
//     console.log("server connceted at 4000");
// })