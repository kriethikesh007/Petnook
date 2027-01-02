const userModel = require("../Model/userSchema");
const petModel = require("../Model/petSchema");
const validatePassword = require("../Utils/passwordValidator");
const { normalizePhoneNumber } = require("../Utils/phone");
const { normalizeLocationFields, validateLocationHierarchy } = require("../Utils/location");
const bcrypt = require("bcrypt");

//Get details of the user by id
const getUserProfile = async (userId) => {
    return await userModel
        .findById(userId)
        .select("-password");
};

//Endpoint to get details of current user
const GetProfile = async (req, res) => {
    try {
        const userId = req.user.id;

        const data = await userModel.findById(userId).select("-password");

        if (!data) {
            return res.status(404).send({
                message: "User not found"
            });
        }

        if (data.isBlocked) {
            return res.status(403).send({
                message: "Your account has been blocked"
            });
        }

        return res.status(200).send({
            message: "Profile fetched successfully",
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

//Updating the details of the user (Name,Phone,Location)
const UpdateProfile = async (req, res) => {
    try {
        const userId = req.user.id;
        const { name, phone, city, region, regionCode, country, countryCode, locationId, cityId } = req.body || {};

        if (!name || !phone || !city) {
            return res.status(400).send(
                { message: "Name, Phone number and city are required" }
            );
        }

        const phoneCheck = normalizePhoneNumber(phone, { allowLegacy: true });
        if (!phoneCheck.valid) {
            return res.status(400).send({
                message: phoneCheck.error,
                errors: [{ field: "phone", message: phoneCheck.error }]
            });
        }

        const data = await userModel.findById(userId);

        if (!data) {
            return res.status(404).send(
                { message: "User not found" }
            );
        }

        if (data.isBlocked) {
            return res.status(403).send({
                message: "Your account has been blocked"
            });
        }

        const rawLocation = normalizeLocationFields({ city, region, regionCode, country, countryCode, locationId, cityId });
        const locCheck = validateLocationHierarchy(rawLocation);
        if (!locCheck.valid) {
            return res.status(400).send({
                message: locCheck.error,
                errors: [{ field: locCheck.field, message: locCheck.error }]
            });
        }
        const location = locCheck.location;

        data.name = name;
        data.phone = phoneCheck.normalized;
        data.city = location.city;
        if (region !== undefined) data.region = location.region;
        if (regionCode !== undefined) data.regionCode = location.regionCode;
        if (country !== undefined) data.country = location.country;
        if (countryCode !== undefined) data.countryCode = location.countryCode;
        if (locationId !== undefined) data.locationId = location.locationId;
        if (cityId !== undefined) data.cityId = location.cityId;

        await data.save();

        const updatedProfile = await getUserProfile(req.user.id);

        return res.status(200).send({
            message: "Profile updated successfully",
            user: updatedProfile
        });

    }
    catch (error) {
        //Handle duplicate mobile number
        if (error.code === 11000) {
            return res.status(409).send({
                message: "Phone number already exists"
            });
        }

        // Handle Mongoose validation errors
        if (error.name === "ValidationError") {
            return res.status(400).send({
                message: error.message
            });
        }

        console.log(error);

        return res.status(500).send({
            message: "Internal server error"
        });
    }
}

const UpdatePassword = async (req, res) => {
    try {
        const userId = req.user.id;
        const { currentPassword, newPassword, confirmPassword } = req.body || {};

        if (
            typeof currentPassword !== "string" ||
            typeof newPassword !== "string" ||
            typeof confirmPassword !== "string" ||
            !currentPassword ||
            !newPassword ||
            !confirmPassword
        ) {
            return res.status(400).send({
                message: "All password fields must be valid strings"
            });
        }


        // Validate the new password using shared validator
        const passwordError = validatePassword(newPassword);

        if (passwordError) {
            return res.status(400).send({
                message: passwordError
            });
        }

        //check if newPwd and confirmPwd matches
        if (newPassword !== confirmPassword) {
            return res.status(400).send({
                message: "New password and confirm password doesn't match"
            });
        }

        const data = await userModel.findById(userId);

        if (!data) {
            return res.status(404).send(
                { message: "User not found" }
            );
        }

        // Check blocked account
        if (data.isBlocked) {
            return res.status(403).send({
                message: "Your account has been blocked"
            });
        }

        const pwd_Match = await bcrypt.compare(currentPassword, data.password);

        //current password is incorrect-case
        if (!pwd_Match) {
            return res.status(401).send({
                message: "Current password is incorrect"
            });
        }

        //check for current and new pwd are same
        if (currentPassword === newPassword) {
            return res.status(400).send({
                message: "Current password and New password are Same"
            });
        }

        //hash the new pwd
        const hashPwd = await bcrypt.hash(newPassword, 10);

        // Atomically update password and increment tokenVersion while guarding against concurrent updates
        const updatedUser = await userModel.findOneAndUpdate(
            {
                _id: userId,
                password: data.password,
                isBlocked: false
            },
            {
                $set: { password: hashPwd },
                $inc: { tokenVersion: 1 }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!updatedUser) {
            return res.status(409).send({
                message: "Password could not be updated due to a concurrent change or account status update. Please try again"
            });
        }

        return res.status(200).send({
            message: "Password changed successfully. Please log in again"
        });
    }

    catch (error) {
        console.error("Password update failed:", error.message);

        return res.status(500).send({
            message: "Internal server error"
        });
    }
}

const GetListedPets = async (req, res) => {
    try {
        const userId = req.user.id;
        const data = await petModel.find({ owner: userId }).select("-reports");

        return res.status(200).send({
            message: data.length > 0
                ? "Pet listings fetched successfully"
                : "No pet listings found",
            pets: data
        });
    }
    catch (error) {
        console.log(error);

        return res.status(500).send({
            message: "Internal server error"
        });
    }
}

module.exports = { GetProfile, UpdateProfile, UpdatePassword, GetListedPets };