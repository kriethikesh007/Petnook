const adoptionModel = require("../Model/adoptionSchema");
const petModel = require("../Model/petSchema");
const userModel = require("../Model/userSchema");
const { normalizePhoneNumber } = require("../Utils/phone");
const mongoose = require("mongoose");

//Endpoint to submit an Adoption application
const CreateApplication = async (req, res) => {
    try {
        const petId = req.params.petId;
        const applicantId = req.user.id;

        //Validate petId
        if (!mongoose.isValidObjectId(petId)) {
            return res.status(400).send({
                message: "Invalid Pet ID"
            });
        }

        // Step 2: Find the pet listing
        const pet = await petModel.findById(petId);

        if (!pet) {
            return res.status(404).send({
                message: "Pet listing not found"
            });
        }


        // Step 3: Check listing status
        if (pet.status !== "APPROVED") {
            return res.status(400).send({
                message: "Only approved listings can receive applications"
            });
        }

        // Step 3b: Refuse new applications on listings from blocked owners
        const owner = await userModel.findById(pet.owner).select("isBlocked");
        if (!owner || owner.isBlocked) {
            return res.status(403).send({
                message: "This listing is currently unavailable"
            });
        }

        // Step 4: Prevent self-application
        if (pet.owner.toString() === String(applicantId)) {
            return res.status(403).send({
                message: "You cannot apply for your own pet listing"
            });
        }

        // Step 5: Retrieve application details
        const {
            message,
            housingType,
            contactPhone,
            hasOtherPets
        } = req.body || {};

        // Step 6: Validate data types
        if (
            typeof message !== "string" ||
            typeof housingType !== "string" ||
            typeof contactPhone !== "string" ||
            typeof hasOtherPets !== "boolean"
        ) {
            return res.status(400).send({
                message: "Valid application details are required"
            });
        }

        // Step 6b: Validate and normalize international phone number
        const phoneCheck = normalizePhoneNumber(contactPhone, { allowLegacy: true });
        if (!phoneCheck.valid) {
            return res.status(400).send({
                message: phoneCheck.error,
                errors: [{ field: "contactPhone", message: phoneCheck.error }]
            });
        }
        const normalizedPhone = phoneCheck.normalized;

        // Step 7: Determine application type
        let applicationType;

        if (pet.listingType === "SALE") {
            applicationType = "SALE_INTEREST";
        }
        else if (
            pet.listingType === "ADOPTION" ||
            pet.listingType === "REHOMING"
        ) {
            applicationType = "ADOPTION";
        }
        else {
            return res.status(400).send({
                message: "Invalid pet listing type"
            });
        }

        // Step 8: Prepare application data
        const application_data = {
            pet: petId,
            applicant: applicantId,
            applicationType: applicationType,
            message: message,
            housingType: housingType,
            contactPhone: normalizedPhone,
            hasOtherPets: hasOtherPets,
            status: "PENDING"
        };

        // Step 9: Allow a WITHDRAWN applicant to reapply by atomically updating the existing record
        const existing = await adoptionModel
            .findOne({ pet: petId, applicant: applicantId })
            .select("status");

        if (existing) {
            if (existing.status !== "WITHDRAWN") {
                return res.status(409).send({
                    message: "You have already applied for this pet"
                });
            }

            const resubmitted = await adoptionModel.findOneAndUpdate(
                {
                    pet: petId,
                    applicant: applicantId,
                    status: "WITHDRAWN"
                },
                {
                    $set: {
                        applicationType: applicationType,
                        message: message,
                        housingType: housingType,
                        contactPhone: normalizedPhone,
                        hasOtherPets: hasOtherPets,
                        status: "PENDING"
                    }
                },
                {
                    new: true,
                    runValidators: true
                }
            );

            if (!resubmitted) {
                return res.status(409).send({
                    message: "You have already applied for this pet"
                });
            }

            return res.status(200).send({
                message: "Application resubmitted successfully",
                application: resubmitted
            });
        }

        // Step 10: Create new application
        const data = await adoptionModel.create(application_data);

        return res.status(201).send({
            message: "Application submitted successfully",
            application: data
        });
    }
    catch (error) {
        // Handle duplicate applications
        if (error.code === 11000) {
            return res.status(409).send({
                message: "You have already applied for this pet"
            });
        }

        // Handle Mongoose validation errors
        if (error.name === "ValidationError") {
            const errors = Object.values(error.errors).map(err => ({
                field: err.path,
                message: err.message
            }));

            return res.status(400).send({
                message: "Application validation failed",
                errors: errors
            });
        }

        // Handle casting errors
        if (error.name === "CastError") {
            return res.status(400).send({
                message: `Invalid value for ${error.path}`
            });
        }

        console.error("Application submission failed:", error);

        return res.status(500).send({
            message: "Internal server error"
        });
    }
};

//Endpoint to submit an Adoption application
const GetSentApplications = async (req, res) => {
    try {
        const user_id = req.user.id;

        const data = await adoptionModel
            .find({ applicant: new mongoose.Types.ObjectId(String(user_id)) })
            .populate(
                "pet",
                "name species breed gender images city region country countryCode listingType price currency status"
            )
            .sort({ createdAt: -1, _id: -1 });

        return res.status(200).send({
            message: data.length > 0
                ? "Sent applications fetched successfully"
                : "No applications found",
            totalApplications: data.length,
            applications: data
        });
    }
    catch (error) {
        console.error("Fetching sent applications failed:", error);

        return res.status(500).send({
            message: "Internal server error"
        });
    }
};

//Endpoint to an view Adoption applications by pet Owner
const GetReceivedApplications = async (req, res) => {
    try {
        const ownerId = req.user.id;
        if (!mongoose.isValidObjectId(ownerId)) {
            return res.status(401).send({ message: "Invalid authenticated user" });
        }

        // Step 1: Retrieve the owner's pet IDs and coerce strictly to ObjectId instances
        const ownerObjectId = new mongoose.Types.ObjectId(String(ownerId));
        const rawPetIds = await petModel.distinct("_id", { owner: ownerObjectId });
        const safePetIds = rawPetIds
            .filter((id) => mongoose.isValidObjectId(id))
            .map((id) => new mongoose.Types.ObjectId(String(id)));

        // Step 2: Retrieve applications for those pets
        const data = await adoptionModel
            .find({
                pet: { $in: safePetIds }
            })
            .populate(
                "pet",
                "name species breed gender images city region country countryCode listingType price currency status"
            )
            .populate(
                "applicant",
                "name email city country"
            )
            .sort({ createdAt: -1, _id: -1 });

        // Step 3: Return received applications
        return res.status(200).send({
            message: data.length > 0
                ? "Received applications fetched successfully"
                : "No applications received",
            totalApplications: data.length,
            applications: data
        });

    }
    catch (error) {
        console.error("Fetching received applications failed:", error);

        return res.status(500).send({
            message: "Internal server error"
        });
    }
};


const UpdateApplicationStatus = async (req, res) => {
    try {
        const applicationId = req.params.id;
        const ownerId = req.user.id;
        const { status } = req.body || {};

        // Step 1: Validate application ID
        if (!mongoose.isValidObjectId(applicationId)) {
            return res.status(400).send({
                message: "Invalid Application ID"
            });
        }

        // Step 2: Validate requested status
        if (!["APPROVED", "REJECTED"].includes(status)) {
            return res.status(400).send({
                message: "Status must be APPROVED or REJECTED"
            });
        }

        // Step 3: Find the application
        const application = await adoptionModel.findById(
            applicationId
        );

        if (!application) {
            return res.status(404).send({
                message: "Application not found"
            });
        }

        // Step 4: Find the associated pet
        const pet = await petModel.findById(application.pet);

        if (!pet) {
            return res.status(404).send({
                message: "Associated pet listing not found"
            });
        }

        // Step 5: Verify pet ownership
        if (pet.owner.toString() !== String(ownerId)) {
            return res.status(403).send({
                message: "You are not authorized to review this application"
            });
        }

        // Step 6: Check current application status
        if (application.status !== "PENDING") {
            return res.status(409).send({
                message: "Only pending applications can be reviewed"
            });
        }

        // Step 7: Check pet listing availability
        if (
            status === "APPROVED" &&
            pet.status !== "APPROVED"
        ) {
            return res.status(400).send({
                message: "Applications can only be approved for approved pet listings"
            });
        }

        // Step 8: Update application status
        const updatedApplication = await adoptionModel.findOneAndUpdate(
            {
                _id: applicationId,
                status: "PENDING"
            },
            {
                $set: { status: status }
            },
            {
                new: true,
                runValidators: true
            }
        );

        // Prevent conflicting simultaneous updates
        if (!updatedApplication) {
            return res.status(409).send({
                message: "Application status has already changed"
            });
        }

        return res.status(200).send({
            message: `Application ${status.toLowerCase()} successfully`,
            application: updatedApplication
        });

    }
    catch (error) {
        if (error.code === 11000) {
            return res.status(409).send({
                message: "Another application for this pet has already been approved"
            });
        }

        console.error("Application status update failed:", error);

        return res.status(500).send({
            message: "Internal server error"
        });
    }
};


const WithdrawApplication = async (req, res) => {
    try {
        const applicationId = req.params.id;
        const applicantId = req.user.id;

        // Step 1: Validate application ID
        if (!mongoose.isValidObjectId(applicationId)) {
            return res.status(400).send({
                message: "Invalid Application ID"
            });
        }

        // Step 2: Find the application
        const application = await adoptionModel.findById(
            applicationId
        );

        if (!application) {
            return res.status(404).send({
                message: "Application not found"
            });
        }

        // Step 3: Verify applicant ownership
        if (application.applicant.toString() !== String(applicantId)) {
            return res.status(403).send({
                message: "You are not authorized to withdraw this application"
            });
        }

        // Step 4: Validate current application status
        if (!["PENDING", "APPROVED"].includes(application.status)) {
            return res.status(409).send({
                message: "Only pending or approved applications can be withdrawn"
            });
        }

        // Step 5: Check associated pet listing
        const pet = await petModel.findById(application.pet);

        if (!pet) {
            return res.status(404).send({
                message: "Associated pet listing not found"
            });
        }

        if (
            application.status === "APPROVED" &&
            pet.status === "CLOSED"
        ) {
            return res.status(409).send({
                message: "Completed applications cannot be withdrawn"
            });
        }

        // Step 6: Withdraw the application
        const updatedApplication = await adoptionModel.findOneAndUpdate(
            {
                _id: applicationId,
                applicant: applicantId,
                status: application.status
            },
            {
                $set: { status: "WITHDRAWN" }
            },
            {
                new: true,
                runValidators: true
            }
        );

        // Prevent conflicting simultaneous updates
        if (!updatedApplication) {
            return res.status(409).send({
                message: "Application status has already changed"
            });
        }

        return res.status(200).send({
            message: "Application withdrawn successfully",
            application: updatedApplication
        });

    }
    catch (error) {
        console.error("Application withdrawal failed:", error);

        return res.status(500).send({
            message: "Internal server error"
        });
    }
};


module.exports = { CreateApplication, GetSentApplications, GetReceivedApplications, UpdateApplicationStatus, WithdrawApplication };