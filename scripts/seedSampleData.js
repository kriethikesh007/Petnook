require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const userModel = require("../Model/userSchema");
const petModel = require("../Model/petSchema");

const NODE_ENV = process.env.NODE_ENV || "";
if (NODE_ENV !== "development" && NODE_ENV !== "test") {
    console.error(
        "Refusing to run seedSampleData.js: set NODE_ENV=development or NODE_ENV=test explicitly (never run against production)."
    );
    process.exit(1);
}

const SEED_PASSWORD = process.env.SEED_SAMPLE_PASSWORD;
if (!SEED_PASSWORD || SEED_PASSWORD.trim().length < 8) {
    console.error(
        "Set SEED_SAMPLE_PASSWORD (at least 8 characters) in your environment before running seedSampleData.js"
    );
    process.exit(1);
}

const SAMPLE_USERS = [
    {
        name: "Lionel Messi",
        email: "messi@gmail.com",
        passwordPlain: SEED_PASSWORD,
        phone: "9876543210",
        city: "Miami",
        country: "United States",
        countryCode: "US",
        role: "USER"
    },
    {
        name: "Cristiano Ronaldo",
        email: "ronaldo@gmail.com",
        passwordPlain: SEED_PASSWORD,
        phone: "9876543211",
        city: "Lisbon",
        country: "Portugal",
        countryCode: "PT",
        role: "USER"
    }
];

const buildSamplePets = (messiId, ronaldoId) => {
    const now = new Date();
    return [
        // --- 5 ADOPTION listings ---
        {
            owner: messiId,
            name: "Hulk",
            species: "DOG",
            breed: "Dogue de Bordeaux",
            gender: "MALE",
            description: "Gentle giant who loves backyard naps, calm walks, and greeting family at the door. Vaccinated and house-trained.",
            city: "Miami",
            country: "United States",
            countryCode: "US",
            ageMonths: 36,
            listingType: "ADOPTION",
            images: [{ url: "/assets/species-dog.jpg", fileId: "seed-adopt-dog-1" }],
            status: "APPROVED",
            approvedAt: now
        },
        {
            owner: ronaldoId,
            name: "Luna",
            species: "CAT",
            breed: "British Shorthair",
            gender: "FEMALE",
            description: "Quiet, affectionate indoor cat who enjoys sunlit windowsills and gentle brushing. Spayed and litter-trained.",
            city: "Lisbon",
            country: "Portugal",
            countryCode: "PT",
            ageMonths: 14,
            listingType: "ADOPTION",
            images: [{ url: "/assets/species-cat.jpg", fileId: "seed-adopt-cat-1" }],
            status: "APPROVED",
            approvedAt: now
        },
        {
            owner: messiId,
            name: "Sky",
            species: "BIRD",
            breed: "Budgerigar",
            gender: "MALE",
            description: "Cheerful budgie who whistles short melodies in the morning and steps comfortably onto fingers.",
            city: "Barcelona",
            country: "Spain",
            countryCode: "ES",
            ageMonths: 10,
            listingType: "ADOPTION",
            images: [{ url: "/assets/species-bird.jpg", fileId: "seed-adopt-bird-1" }],
            status: "APPROVED",
            approvedAt: now
        },
        {
            owner: ronaldoId,
            name: "Shelly",
            species: "OTHER",
            breed: "Red-eared Slider Turtle",
            gender: "FEMALE",
            description: "Calm freshwater turtle thriving on leafy greens and basking time. Comes with care notes for tank setup.",
            city: "Madrid",
            country: "Spain",
            countryCode: "ES",
            ageMonths: 30,
            listingType: "ADOPTION",
            images: [{ url: "/assets/species-turtle.jpg", fileId: "seed-adopt-turtle-1" }],
            status: "APPROVED",
            approvedAt: now
        },
        {
            owner: messiId,
            name: "Mochi",
            species: "OTHER",
            breed: "Holland Lop Rabbit",
            gender: "FEMALE",
            description: "Curious and litter-trained rabbit who enjoys fresh timothy hay, cardboard tunnels, and quiet evenings.",
            city: "Rosario",
            country: "Argentina",
            countryCode: "AR",
            ageMonths: 16,
            listingType: "ADOPTION",
            images: [{ url: "/assets/species-other.jpg", fileId: "seed-adopt-rabbit-1" }],
            status: "APPROVED",
            approvedAt: now
        },

        // --- 5 SALE (retail/marketplace) listings ---
        {
            owner: ronaldoId,
            name: "Max",
            species: "DOG",
            breed: "Golden Retriever",
            gender: "MALE",
            description: "Friendly, energetic Golden Retriever puppy raised around children. First vaccinations and health check completed.",
            city: "Lisbon",
            country: "Portugal",
            countryCode: "PT",
            ageMonths: 5,
            listingType: "SALE",
            price: 650,
            currency: "USD",
            images: [{ url: "/assets/species-dog.jpg", fileId: "seed-sale-dog-1" }],
            status: "APPROVED",
            approvedAt: now
        },
        {
            owner: messiId,
            name: "Bella",
            species: "CAT",
            breed: "Persian Cat",
            gender: "FEMALE",
            description: "Fluffy, well-socialized Persian kitten with a calm temperament. Dewormed and vet-checked.",
            city: "Miami",
            country: "United States",
            countryCode: "US",
            ageMonths: 6,
            listingType: "SALE",
            price: 450,
            currency: "USD",
            images: [{ url: "/assets/species-cat.jpg", fileId: "seed-sale-cat-1" }],
            status: "APPROVED",
            approvedAt: now
        },
        {
            owner: ronaldoId,
            name: "Rio",
            species: "BIRD",
            breed: "Cockatiel",
            gender: "MALE",
            description: "Hand-tamed cockatiel who loves shoulder perches and soft whistling. Eats pellets and fresh veggies.",
            city: "Porto",
            country: "Portugal",
            countryCode: "PT",
            ageMonths: 12,
            listingType: "SALE",
            price: 180,
            currency: "USD",
            images: [{ url: "/assets/species-bird.jpg", fileId: "seed-sale-bird-1" }],
            status: "APPROVED",
            approvedAt: now
        },
        {
            owner: messiId,
            name: "Rocky",
            species: "DOG",
            breed: "Beagle",
            gender: "MALE",
            description: "Playful tricolor Beagle pup with great recall basics and a big nose for treats. Ready for an active home.",
            city: "Miami",
            country: "United States",
            countryCode: "US",
            ageMonths: 8,
            listingType: "SALE",
            price: 500,
            currency: "USD",
            images: [{ url: "/assets/species-dog.jpg", fileId: "seed-sale-dog-2" }],
            status: "APPROVED",
            approvedAt: now
        },
        {
            owner: ronaldoId,
            name: "Coco",
            species: "OTHER",
            breed: "Guinea Pig",
            gender: "FEMALE",
            description: "Healthy, gentle guinea pig accustomed to daily handling and fresh bell peppers and hay.",
            city: "Lisbon",
            country: "Portugal",
            countryCode: "PT",
            ageMonths: 7,
            listingType: "SALE",
            price: 60,
            currency: "USD",
            images: [{ url: "/assets/species-other.jpg", fileId: "seed-sale-other-1" }],
            status: "APPROVED",
            approvedAt: now
        },

        // --- 5 REHOMING listings ---
        {
            owner: messiId,
            name: "Mateo",
            species: "DOG",
            breed: "Labrador Retriever",
            gender: "MALE",
            description: "Loyal Labrador who loves swimming, fetching tennis balls, and resting beside the sofa after a long walk.",
            city: "Barcelona",
            country: "Spain",
            countryCode: "ES",
            ageMonths: 48,
            listingType: "REHOMING",
            rehomingReason: "Relocating internationally to an apartment without a yard for a large dog.",
            images: [{ url: "/assets/species-dog.jpg", fileId: "seed-rehome-dog-1" }],
            status: "APPROVED",
            approvedAt: now
        },
        {
            owner: ronaldoId,
            name: "Nala",
            species: "CAT",
            breed: "Siamese Cat",
            gender: "FEMALE",
            description: "Vocal, intelligent Siamese who bonds closely with her people and loves feather wand play.",
            city: "Riyadh",
            country: "Saudi Arabia",
            countryCode: "SA",
            ageMonths: 26,
            listingType: "REHOMING",
            rehomingReason: "A family member developed severe cat allergies and we want a loving home.",
            images: [{ url: "/assets/species-cat.jpg", fileId: "seed-rehome-cat-1" }],
            status: "APPROVED",
            approvedAt: now
        },
        {
            owner: messiId,
            name: "Sunny",
            species: "BIRD",
            breed: "Lovebird",
            gender: "FEMALE",
            description: "Bright, curious peach-faced lovebird who thrives on social interaction and wooden chew toys.",
            city: "Miami",
            country: "United States",
            countryCode: "US",
            ageMonths: 18,
            listingType: "REHOMING",
            rehomingReason: "Travel schedule changed and I can no longer provide daily out-of-cage time.",
            images: [{ url: "/assets/species-bird.jpg", fileId: "seed-rehome-bird-1" }],
            status: "APPROVED",
            approvedAt: now
        },
        {
            owner: ronaldoId,
            name: "Bruno",
            species: "DOG",
            breed: "German Shepherd",
            gender: "MALE",
            description: "Obedience-trained German Shepherd who is great with morning jogs and loves learning new commands.",
            city: "Madrid",
            country: "Spain",
            countryCode: "ES",
            ageMonths: 40,
            listingType: "REHOMING",
            rehomingReason: "Downsizing our home and looking for a family with more space and active routines.",
            images: [{ url: "/assets/species-dog.jpg", fileId: "seed-rehome-dog-2" }],
            status: "APPROVED",
            approvedAt: now
        },
        {
            owner: messiId,
            name: "Pebble",
            species: "OTHER",
            breed: "Russian Tortoise",
            gender: "MALE",
            description: "Hardy, low-noise tortoise who enjoys warm enclosures and dandelion greens during the day.",
            city: "Rosario",
            country: "Argentina",
            countryCode: "AR",
            ageMonths: 60,
            listingType: "REHOMING",
            rehomingReason: "Moving to a much colder climate where maintaining his outdoor pen is difficult.",
            images: [{ url: "/assets/species-turtle.jpg", fileId: "seed-rehome-turtle-1" }],
            status: "APPROVED",
            approvedAt: now
        }
    ];
};

const seed = async () => {
    if (!process.env.MONGO_URL) {
        throw new Error("MONGO_URL is not set in environment");
    }

    await mongoose.connect(process.env.MONGO_URL);
    console.log("Connected to MongoDB");

    try {
        const userMap = {};

        for (const entry of SAMPLE_USERS) {
            let user = await userModel.findOne({ email: entry.email });
            if (!user) {
                const hashedPassword = await bcrypt.hash(entry.passwordPlain, 10);
                user = await userModel.create({
                    name: entry.name,
                    email: entry.email,
                    password: hashedPassword,
                    phone: entry.phone,
                    city: entry.city,
                    country: entry.country,
                    countryCode: entry.countryCode,
                    role: entry.role,
                    isBlocked: false,
                    tokenVersion: 0
                });
                console.log(`Created user: ${entry.email}`);
            } else {
                console.log(`User already exists, skipping: ${entry.email}`);
            }
            userMap[entry.email] = user;
        }

        const pets = buildSamplePets(
            userMap["messi@gmail.com"]._id,
            userMap["ronaldo@gmail.com"]._id
        );

        let createdCount = 0;
        let skippedCount = 0;

        for (const pet of pets) {
            const exists = await petModel.findOne({
                owner: pet.owner,
                name: pet.name,
                listingType: pet.listingType
            });
            if (exists) {
                skippedCount += 1;
                continue;
            }
            await petModel.create(pet);
            createdCount += 1;
        }

        console.log(
            `Seed complete. Pets created: ${createdCount}, skipped (already existed): ${skippedCount}.`
        );
    } finally {
        await mongoose.disconnect();
        console.log("Disconnected from MongoDB");
    }
};

seed().catch((error) => {
    console.error("Seed failed:", error.message);
    process.exit(1);
});