const petModel = require("../Model/petSchema");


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

module.exports = { GetPets, GetPetById };