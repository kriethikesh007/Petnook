const bcrypt = require("bcrypt");
const userModel = require("../Model/userSchema");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const Register = async (req, res) => {
  let user_data = req.body;
  try {
    bcrypt.hash(user_data.password, 10, (error, hp) => {

      if (!error) {
        user_data.password = hp;
        let cred = userModel.create(user_data)
          .then(() => {
            res.status(201).send("User created");
          })
          .catch((error) => {
            console.log({ Message: error.Message });
          });
      }
    });
  }
  catch (error) {
    console.log({ Message: error.Message });
    res.status(500).send("An error occurred");
  }
};

const Login = async (req, res) => {
  let user_data = req.body;

  try {
    let data = await userModel.findOne({ email: user_data.email });

    if (data) {
      bcrypt.compare(user_data.password, data.password, (error, success) => {

        if (error) {
          console.log({ Message: error.Message });
          res.status(500);
        }

        if (success) {

          jwt.sign({ id: data._id, email: data.email, role: data.role }, process.env.JWT_CODE, (error, token) => {
            if (error) {
              console.log({ Message: error.Message });
              res.status(500);
            }
            if (token) {
              res.send({ message: "The login is successful", Token: token });
            }

          });

        }
        else {
          res.status(401).send({ message: "Invalid password" });
        }
      });

    }
    else {
      res.status(401).send({ message: "User not found" });
    }

  }

  catch (error) {
    console.log({ Message: error.Message });
    res.status(500).send("An error occurred");
  }
};

const Getme = async (req, res) => {
  try {
    const userId = req.user.id;
    const data = await userModel.findById(userId).select("-password");

    if (!data) {
      return res.status(404).send({ message: "User not found" });
    }

    else if (data.isBlocked) {
      return res.status(403).send({
        message: "Your account has been blocked"
      });
    }

    return res.status(200).send({
      message: "User details fetched successfully",
      user: data
    });
  }
  catch (error) {
    console.log(error);

    return res.status(500).send({
      message: "Internal server error"
    });
  }
}

module.exports = { Register, Login, Getme };