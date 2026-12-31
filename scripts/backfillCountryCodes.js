/**
 * Safe, idempotent, narrowly scoped migration script for confirmed Petnook
 * sample fixtures (`images.fileId` starting with `seed-`).
 *
 * - DRY RUN BY DEFAULT — zero database writes unless `--apply` is passed.
 * - NEVER guesses countries from city names on genuine user-created listings.
 * - Refuses `--apply` against NODE_ENV=production.
 *
 * Usage:
 *   node scripts/backfillCountryCodes.js
 *   node scripts/backfillCountryCodes.js --apply
 */
require("dotenv").config();
const mongoose = require("mongoose");
const petModel = require("../Model/petSchema");

const SHOULD_APPLY = process.argv.includes("--apply");

// Authoritative mapping keyed ONLY by known seed fixture fileId (never by city name alone)
const SEED_FIXTURE_COUNTRIES = new Map([
    ["seed-adopt-dog-1", { country: "United States", countryCode: "US" }],
    ["seed-adopt-cat-1", { country: "Portugal", countryCode: "PT" }],
    ["seed-adopt-bird-1", { country: "Spain", countryCode: "ES" }],
    ["seed-adopt-turtle-1", { country: "Spain", countryCode: "ES" }],
    ["seed-adopt-rabbit-1", { country: "Argentina", countryCode: "AR" }],
    ["seed-sale-dog-1", { country: "Portugal", countryCode: "PT" }],
    ["seed-sale-cat-1", { country: "United States", countryCode: "US" }],
    ["seed-sale-bird-1", { country: "Portugal", countryCode: "PT" }],
    ["seed-sale-dog-2", { country: "United States", countryCode: "US" }],
    ["seed-sale-other-1", { country: "Portugal", countryCode: "PT" }],
    ["seed-rehome-dog-1", { country: "Spain", countryCode: "ES" }],
    ["seed-rehome-cat-1", { country: "Saudi Arabia", countryCode: "SA" }],
    ["seed-rehome-bird-1", { country: "United States", countryCode: "US" }],
    ["seed-rehome-dog-2", { country: "Spain", countryCode: "ES" }],
    ["seed-rehome-turtle-1", { country: "Argentina", countryCode: "AR" }],
]);

async function run() {
    if (process.env.NODE_ENV === "production" && SHOULD_APPLY) {
        console.error("Refusing to run --apply against NODE_ENV=production.");
        process.exit(1);
    }

    if (!process.env.MONGO_URL) {
        console.error("Missing MONGO_URL environment variable.");
        process.exit(1);
    }

    await mongoose.connect(process.env.MONGO_URL);
    const legacy = await petModel.find({
        $or: [
            { countryCode: { $exists: false } },
            { countryCode: "" },
            { countryCode: null },
        ],
    }).select("name city country countryCode images.fileId").lean();

    console.log(`Found ${legacy.length} listing(s) missing countryCode (mode: ${SHOULD_APPLY ? "APPLY" : "DRY-RUN"}).`);

    let matchedCount = 0;
    let manualCount = 0;

    for (const pet of legacy) {
        const firstFileId = String(pet.images?.[0]?.fileId || "");
        const fixtureMeta = SEED_FIXTURE_COUNTRIES.get(firstFileId) || null;
        if (!fixtureMeta) {
            manualCount += 1;
            console.log(`  [PROTECTED / MANUAL REVIEW] "${pet.name}" (${pet.city || "no city"}, fileId=${firstFileId || "none"}) — not a known seed fixture.`);
            continue;
        }
        matchedCount += 1;
        console.log(`  [${SHOULD_APPLY ? "UPDATING" : "WOULD UPDATE"}] "${pet.name}" (${pet.city}, ${firstFileId}) -> ${fixtureMeta.country} (${fixtureMeta.countryCode})`);
        if (SHOULD_APPLY) {
            await petModel.updateOne(
                { _id: pet._id },
                { $set: { country: fixtureMeta.country, countryCode: fixtureMeta.countryCode } },
            );
        }
    }

    console.log(`Summary: ${matchedCount} confirmed seed fixture(s), ${manualCount} protected user record(s).`);
    await mongoose.connection.close();
}

run().catch((err) => {
    console.error("Migration script failed:", err.message);
    process.exit(1);
});
