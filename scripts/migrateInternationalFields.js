/**
 * Petnook V3.3 — Safe International Data Audit & Migration Script
 *
 * Purpose:
 * - Audits existing users, pets, and applications for legacy phone numbers,
 *   missing currency codes on SALE listings, and missing country/region metadata.
 * - Normalizes whitespace/casing on existing currency & countryCode fields when present.
 * - NEVER guesses or silently assigns +91, a country, or a currency to legacy records.
 * - Idempotent and DRY-RUN by default.
 *
 * Backup before running with --apply:
 *   mongodump --uri="$MONGO_URI" --out="./backup-petnook-pre-v3.3"
 *
 * Usage:
 *   node scripts/migrateInternationalFields.js           (dry run — read-only)
 *   node scripts/migrateInternationalFields.js --apply   (applies safe normalization only)
 */

require("dotenv").config();
const mongoose = require("mongoose");
const userModel = require("../Model/userSchema");
const petModel = require("../Model/petSchema");
const adoptionModel = require("../Model/adoptionSchema");
const { isValidCurrencyCode } = require("../Utils/currency");
const { LEGACY_TEN_DIGIT_REGEX, E164_REGEX } = require("../Utils/phone");

const APPLY = process.argv.includes("--apply");

async function run() {
    const uri = process.env.MONGO_URL || process.env.MONGO_URI;
    if (!uri) {
        console.error("Missing MONGO_URL / MONGO_URI in environment.");
        process.exit(1);
    }

    await mongoose.connect(uri);
    console.log(`Connected. Mode: ${APPLY ? "APPLY" : "DRY-RUN (no writes)"}`);

    // 1. Audit users (no PII logged)
    const users = await userModel.find().select("phone countryCode country region city").lean();
    let legacyPhoneUsers = 0;
    let e164PhoneUsers = 0;
    let invalidPhoneUsers = 0;
    let missingCountryUsers = 0;
    const phoneCounts = new Map();

    for (const u of users) {
        const p = String(u.phone || "").trim();
        phoneCounts.set(p, (phoneCounts.get(p) || 0) + 1);
        if (E164_REGEX.test(p)) e164PhoneUsers += 1;
        else if (LEGACY_TEN_DIGIT_REGEX.test(p)) legacyPhoneUsers += 1;
        else invalidPhoneUsers += 1;

        if (!u.countryCode && !u.country) missingCountryUsers += 1;
    }

    let duplicatePhones = 0;
    for (const count of phoneCounts.values()) {
        if (count > 1) duplicatePhones += 1;
    }

    console.log("Users summary:", {
        total: users.length,
        e164Phones: e164PhoneUsers,
        legacy10DigitPhonesPreserved: legacyPhoneUsers,
        unrecognizedPhones: invalidPhoneUsers,
        duplicatePhoneValues: duplicatePhones,
        missingCountryMetadata: missingCountryUsers
    });

    // 2. Audit pets & normalize uppercase currency/countryCode if already provided
    const pets = await petModel.find().select("listingType currency countryCode").lean();
    let saleListingsTotal = 0;
    let saleMissingCurrency = 0;
    let saleInvalidCurrency = 0;
    let petsMissingCountry = 0;
    let normalizedPetCount = 0;

    for (const p of pets) {
        const updates = {};
        if (p.listingType === "SALE") {
            saleListingsTotal += 1;
            if (!p.currency) {
                saleMissingCurrency += 1;
            } else {
                const upper = String(p.currency).trim().toUpperCase();
                if (!isValidCurrencyCode(upper)) {
                    saleInvalidCurrency += 1;
                } else if (upper !== p.currency) {
                    updates.currency = upper;
                }
            }
        }
        if (!p.countryCode) {
            petsMissingCountry += 1;
        } else {
            const upperCc = String(p.countryCode).trim().toUpperCase();
            if (/^[A-Z]{2}$/.test(upperCc) && upperCc !== p.countryCode) {
                updates.countryCode = upperCc;
            }
        }

        if (Object.keys(updates).length > 0) {
            normalizedPetCount += 1;
            if (APPLY) {
                await petModel.updateOne({ _id: p._id }, { $set: updates });
            }
        }
    }

    console.log("Pets summary:", {
        total: pets.length,
        saleListingsTotal,
        saleMissingCurrencyPreserved: saleMissingCurrency,
        saleInvalidCurrency,
        missingCountryCode: petsMissingCountry,
        safeNormalizations: normalizedPetCount,
        applied: APPLY
    });

    // 3. Audit applications (no PII logged)
    const apps = await adoptionModel.find().select("contactPhone").lean();
    let legacyAppPhones = 0;
    let e164AppPhones = 0;
    for (const a of apps) {
        const p = String(a.contactPhone || "").trim();
        if (E164_REGEX.test(p)) e164AppPhones += 1;
        else if (LEGACY_TEN_DIGIT_REGEX.test(p)) legacyAppPhones += 1;
    }

    console.log("Applications summary:", {
        total: apps.length,
        e164Phones: e164AppPhones,
        legacy10DigitPhonesPreserved: legacyAppPhones
    });

    await mongoose.disconnect();
    console.log("Done.");
}

run().catch(async (err) => {
    console.error("Migration script failed:", err.message);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
});
