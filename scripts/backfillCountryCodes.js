/**
 * Safe, reviewable migration script to inspect (and optionally backfill)
 * missing `country` / `countryCode` fields on legacy Pet listings.
 *
 * DRY RUN BY DEFAULT — makes ZERO database changes unless `--apply` is passed.
 * Never silently guesses ambiguous city names.
 *
 * Usage:
 *   node scripts/backfillCountryCodes.js
 *   node scripts/backfillCountryCodes.js --apply
 */
require("dotenv").config();
const mongoose = require("mongoose");
const petModel = require("../Model/petSchema");

const SHOULD_APPLY = process.argv.includes("--apply");

// Explicit, unambiguous city -> ISO 3166-1 alpha-2 suggestions for manual review only
const REVIEW_SUGGESTIONS = new Map([
    ["madrid", { country: "Spain", countryCode: "ES" }],
    ["barcelona", { country: "Spain", countryCode: "ES" }],
    ["lisbon", { country: "Portugal", countryCode: "PT" }],
    ["tokyo", { country: "Japan", countryCode: "JP" }],
    ["toronto", { country: "Canada", countryCode: "CA" }],
    ["sydney", { country: "Australia", countryCode: "AU" }],
    ["jaipur", { country: "India", countryCode: "IN" }],
    ["chennai", { country: "India", countryCode: "IN" }],
]);

async function run() {
    if (process.env.NODE_ENV === "production" && SHOULD_APPLY) {
        console.error("Refusing to run --apply against NODE_ENV=production. Review and apply in staging first.");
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
    }).select("name city country countryCode listingType status").lean();

    console.log(`Found ${legacy.length} listing(s) missing countryCode (mode: ${SHOULD_APPLY ? "APPLY" : "DRY-RUN"}).`);

    for (const pet of legacy) {
        const key = String(pet.city || "").trim().toLowerCase();
        const suggestion = REVIEW_SUGGESTIONS.get(key) || null;
        if (!suggestion) {
            console.log(`  [MANUAL REVIEW] "${pet.name}" (${pet.city || "no city"}) — no unambiguous suggestion.`);
            continue;
        }
        console.log(`  [${SHOULD_APPLY ? "UPDATING" : "WOULD UPDATE"}] "${pet.name}" (${pet.city}) -> ${suggestion.country} (${suggestion.countryCode})`);
        if (SHOULD_APPLY) {
            await petModel.updateOne(
                { _id: pet._id },
                { $set: { country: suggestion.country, countryCode: suggestion.countryCode } },
            );
        }
    }

    await mongoose.connection.close();
    console.log("Done.");
}

run().catch((err) => {
    console.error("Migration script failed:", err.message);
    process.exit(1);
});
