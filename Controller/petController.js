const petModel = require("../Model/petSchema");
const userModel = require("../Model/userSchema");
const fs = require("fs/promises");

//Endpoint to Retrieve all the pets
const GetPets = async (req, res) => {
    try {
        const { listingType, species, city, q, page = 1 } = req.query;
        let filters = { status: "APPROVED" };

        if (listingType) {
            filters.listingType = listingType;
        }
        if (species) {
            filters.species = species;
        }
        if (city) {
            filters.city = city;
        }
        if (q) {
            filters.name = { $regex: q, $options: "i" };
        }

        const pageNumber = Number(page);

        if (!Number.isInteger(pageNumber) || pageNumber < 1) {
            return res.status(400).send({
                message: "Page must be a positive integer"
            });
        }

        const limit = 10;
        const skip = (pageNumber - 1) * limit;

        const data = await petModel.find(filters).sort({ createdAt: -1 }).skip(skip).limit(limit);

        const total = await petModel.countDocuments(filters);

        return res.status(200).send({
            message: "Pets fetched successfully",
            currentPage: pageNumber,
            totalPages: Math.ceil(total / limit),
            totalPets: total,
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

//Endpoint to Retrieve a specific pet by id
const GetPetById = async (req, res) => {
    try {
        const petId = req.params.id;

        const data = await petModel.findOne({
            _id: petId,
            status: "APPROVED"
        });

        if (!data) {
            return res.status(404).send({
                message: "No pet listings found"
            });
        }

        return res.status(200).send({
            message: "Data of pet has been fetched successfully",
            pet: data
        });
    }
    catch (error) {
        console.log(error);
        return res.status(500).send({
            message: "Internal server error"
        });
    }
}

//Function to clean uploaded files if an error occurs while processing
const cleanupUploadedFiles = async (files = []) => {
    await Promise.all(
        files.map((file) =>
            fs.unlink(file.path).catch((error) => {
                if (error.code !== "ENOENT") {
                    console.error("File cleanup failed:", error);
                }
            })
        )
    );
}

//Endpoint to create an Pet
const CreatePet = async (req, res) => {
    try {
        const owner = req.user.id;

        const owner_data = await userModel.findById(owner);
        if (!owner_data) {
            await cleanupUploadedFiles(req.files);

            return res.status(404).send({
                message: "User not found"
            });
        }

        if (owner_data.isBlocked) {
            await cleanupUploadedFiles(req.files);

            return res.status(403).send({
                message: "Your account has been blocked"
            });
        }
        console.log("Request Body:", req.body);
        console.log("Uploaded Files:", req.files);
        const files = req.files;
        if (!req.files || req.files.length === 0) {
            return res.status(400).send({
                message: "At least one image is required"
            });
        }
        const images = files.map((file) => ({
            url: `/uploads/pets/${file.filename}`,
            publicId: file.filename
        }));

        const pet_data = {
            name: req.body.name,
            species: req.body.species,
            breed: req.body.breed,
            gender: req.body.gender,
            description: req.body.description,
            city: req.body.city,
            ageMonths: req.body.ageMonths,
            listingType: req.body.listingType,
            price: req.body.price,
            rehomingReason: req.body.rehomingReason,
            owner: owner,
            images: images,
            status: "PENDING"
        };

        const data = await petModel.create(pet_data);

        return res.status(201).send({
            message: "Pets data successfully uploaded",
            pet: data
        });

    }
    catch (error) {

        //Calling the clean-up function
        await cleanupUploadedFiles(req.files);

        console.log(error);
        return res.status(500).send({
            message: "Internal server error"
        });
    }
}

module.exports = { GetPets, GetPetById, CreatePet };