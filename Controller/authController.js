const bcrypt = require("bcrypt");
const userModel = require("../Model/userSchema");
const validatePassword = require("../Utils/passwordValidator");
const { normalizePhoneNumber } = require("../Utils/phone");
const { normalizeLocationFields, validateLocationHierarchy } = require("../Utils/location");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const Register = async (req, res) => {
  try {
    const { name, email, password, phone, city, region, regionCode, country, countryCode, locationId, cityId } = req.body || {};

    // Validate the original password
    const passwordError = validatePassword(password);

    if (passwordError) {
      return res.status(400).send({
        message: passwordError
      });
    }

    // Validate and normalize international phone number (never guesses a country code)
    const phoneCheck = normalizePhoneNumber(phone, { allowLegacy: true });
    const rawLocation = normalizeLocationFields({ city, region, regionCode, country, countryCode, locationId, cityId });
    const locCheck = validateLocationHierarchy(rawLocation);
    if (!locCheck.valid) {
      return res.status(400).send({
        message: locCheck.error,
        errors: [{ field: locCheck.field, message: locCheck.error }]
      });
    }
    const location = locCheck.location;

    // Create candidate user document so all field validation errors are reported together
    const hashedPassword = await bcrypt.hash(password, 10);
    const candidate = new userModel({
      name,
      email,
      password: hashedPassword,
      phone: phoneCheck.valid ? phoneCheck.normalized : phone,
      city: location.city,
      region: location.region,
      regionCode: location.regionCode,
      country: location.country,
      countryCode: location.countryCode,
      locationId: location.locationId,
      cityId: location.cityId,
      role: "USER",
      isBlocked: false,
      tokenVersion: 0
    });

    const validationError = candidate.validateSync();
    if (validationError || !phoneCheck.valid) {
      const errors = validationError
        ? Object.values(validationError.errors).map((err) => ({
            field: err.path,
            message: err.message
          }))
        : [];
      if (!phoneCheck.valid && !errors.some((e) => e.field === "phone")) {
        errors.push({ field: "phone", message: phoneCheck.error });
      }
      return res.status(400).send({
        message: "Registration validation failed",
        errors
      });
    }

    await candidate.save();

    return res.status(201).send({
      message: "User created successfully"
    });
  }
  catch (error) {
    if (error.code === 11000) {
      const duplicateField =
        error.keyPattern?.email || error.keyValue?.email
          ? "Email"
          : error.keyPattern?.phone || error.keyValue?.phone
            ? "Phone number"
            : "Account detail";

      return res.status(409).send({
        message: `${duplicateField} already exists`
      });
    }

    if (error.name === "ValidationError") {
      const errors = Object.values(error.errors).map((err) => ({
        field: err.path,
        message: err.message
      }));

      return res.status(400).send({
        message: "Registration validation failed",
        errors
      });
    }

    console.error("Registration failed:", error.message);

    return res.status(500).send({
      message: "An error occurred"
    });
  }
};

const DUMMY_PASSWORD_HASH = bcrypt.hashSync(
  "PetnookDummyPassword",
  10
);

const Login = async (req, res) => {
  try {
    const { email, password } = req.body || {};

    // Validate incoming credentials
    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).send({
        message: "Valid email and password are required"
      });
    }

    // Retrieve the user
    const data = await userModel.findOne({
      email: email.trim().toLowerCase()
    });

    // Verify password and reduce timing differences
    const isPasswordValid = await bcrypt.compare(
      password,
      data ? data.password : DUMMY_PASSWORD_HASH
    );

    // Verify credentials
    if (!data || !isPasswordValid) {
      return res.status(401).send({
        message: "Invalid email or password"
      });
    }

    // Verify account status
    if (data.isBlocked) {
      return res.status(403).send({
        message: "Your account has been blocked"
      });
    }

    // Generate JWT
    const token = jwt.sign(
      {
        id: data._id,
        email: data.email,
        role: data.role,
        tokenVersion: data.tokenVersion
      },
      process.env.JWT_CODE,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || "1h",
        algorithm: "HS256"
      }
    );

    // Send successful response
    return res.status(200).send({
      message: "The login is successful",
      Token: token
    });
  }
  catch (error) {
    console.error("Login failed:", error.message);

    return res.status(500).send({
      message: "Internal server error"
    });
  }
};

const Getme = async (req, res) => {
  try {
    const userId = req.user.id;
    const data = await userModel.findById(userId).select("-password -tokenVersion");

    if (!data) {
      return res.status(404).send({ message: "User not found" });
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