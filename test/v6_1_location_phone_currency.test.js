const { describe, it, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");

process.env.JWT_CODE = "test-jwt-secret-key-v61-do-not-use-in-prod";
process.env.JWT_EXPIRES_IN = "1h";
process.env.IMAGEKIT_PRIVATE_KEY = "dummy_imagekit_private_key";

const app = require("../app");
const userModel = require("../Model/userSchema");
const petModel = require("../Model/petSchema");
const { normalizeLocationFields, validateLocationHierarchy, loadCountryData } = require("../Utils/location");
const { normalizePhoneNumber } = require("../Utils/phone");

let mongoServer;
let dummyPasswordHash;

const makeToken = (user) =>
    jwt.sign(
        {
            id: user._id.toString(),
            email: user.email,
            role: user.role,
            tokenVersion: user.tokenVersion
        },
        process.env.JWT_CODE,
        { expiresIn: "1h", algorithm: "HS256" }
    );

const seedUser = async (overrides = {}) => {
    const suffix = new mongoose.Types.ObjectId().toString().slice(-6);
    return userModel.create({
        name: "Test User",
        email: `v61-${suffix}@example.com`,
        password: dummyPasswordHash,
        phone: `+1415555${String(Math.floor(1000 + Math.random() * 8999))}`,
        city: "San Francisco",
        region: "California",
        regionCode: "CA",
        country: "United States",
        countryCode: "US",
        role: "USER",
        isBlocked: false,
        tokenVersion: 0,
        ...overrides
    });
};

const seedPet = async (ownerId, overrides = {}) =>
    petModel.create({
        owner: ownerId,
        name: "Milo",
        species: "DOG",
        breed: "Beagle",
        gender: "MALE",
        description: "Playful dog looking for a caring home.",
        city: "Coimbatore",
        region: "Tamil Nadu",
        regionCode: "25",
        country: "India",
        countryCode: "IN",
        ageMonths: 12,
        listingType: "ADOPTION",
        images: [{ url: "https://example.com/milo.jpg", fileId: "dummy-file-id" }],
        status: "APPROVED",
        ...overrides
    });

describe("Petnook V6.1 — Global Location, Phone & Currency", () => {
    before(async () => {
        mongoServer = await MongoMemoryServer.create({
            instance: { launchTimeout: 60000 }
        });
        await mongoose.connect(mongoServer.getUri());
        dummyPasswordHash = await bcrypt.hash("StrongPass@123", 4);
        await Promise.all([userModel.init(), petModel.init()]);
    });

    after(async () => {
        await mongoose.disconnect();
        if (mongoServer) await mongoServer.stop();
    });

    beforeEach(async () => {
        await Promise.all([userModel.deleteMany({}), petModel.deleteMany({})]);
    });

    describe("Frontend international helpers (ESM)", () => {
        it("synchronizes calling codes and handles shared +1 (US/CA) & duplicate prefix paste", async () => {
            const intl = await import("../frontend/src/utils/international.js");

            assert.equal(intl.getCallingCodeForCountry("IN"), "+91");
            assert.equal(intl.getCallingCodeForCountry("US"), "+1");
            assert.equal(intl.getCallingCodeForCountry("CA"), "+1");
            assert.equal(intl.getCallingCodeForCountry("GB"), "+44");
            assert.equal(intl.getCallingCodeForCountry("AU"), "+61");
            assert.equal(intl.getCallingCodeForCountry("DE"), "+49");
            assert.equal(intl.getCallingCodeForCountry("JP"), "+81");
            assert.equal(intl.getCallingCodeForCountry("AE"), "+971");
            assert.equal(intl.getCallingCodeForCountry("BR"), "+55");

            // Shared calling code disambiguation (+1 US vs CA)
            const caParsed = intl.parseInitialPhone("+14165550199", "CA");
            assert.equal(caParsed.callingCode, "+1");
            assert.equal(caParsed.countryCode, "CA");

            const usParsed = intl.parseInitialPhone("+14155550199", "US");
            assert.equal(usParsed.callingCode, "+1");
            assert.equal(usParsed.countryCode, "US");

            // Manual override to different country calling code stays valid
            const overrideParsed = intl.parseInitialPhone("+447911123456", "IN");
            assert.equal(overrideParsed.countryCode, "GB");
            assert.equal(overrideParsed.callingCode, "+44");

            // Prevent duplicate calling codes on paste
            assert.equal(intl.formatToE164("IN", "+91 98765 43210"), "+919876543210");
            assert.equal(intl.formatToE164("IN", "+91+919876543210"), "+919876543210");
            assert.equal(intl.formatToE164("IN", "91919876543210"), "+919876543210");
            assert.equal(intl.validateInternationalPhone("+447911123456", { allowLegacy: false }), true);
            assert.equal(intl.validateInternationalPhone("+819012345678", { allowLegacy: false }), true);
        });

        it("maps countries to ISO 4217 currencies and multi-currency lists", async () => {
            const cc = await import("../frontend/src/utils/countryCurrency.js");

            assert.equal(cc.getDefaultCurrencyForCountry("IN"), "INR");
            assert.equal(cc.getDefaultCurrencyForCountry("US"), "USD");
            assert.equal(cc.getDefaultCurrencyForCountry("GB"), "GBP");
            assert.equal(cc.getDefaultCurrencyForCountry("DE"), "EUR");
            assert.equal(cc.getDefaultCurrencyForCountry("FR"), "EUR");
            assert.equal(cc.getDefaultCurrencyForCountry("JP"), "JPY");
            assert.equal(cc.getDefaultCurrencyForCountry("CA"), "CAD");
            assert.equal(cc.getDefaultCurrencyForCountry("AU"), "AUD");
            assert.equal(cc.getDefaultCurrencyForCountry("SG"), "SGD");
            assert.equal(cc.getDefaultCurrencyForCountry("AE"), "AED");
            assert.equal(cc.getDefaultCurrencyForCountry("SA"), "SAR");
            assert.equal(cc.getDefaultCurrencyForCountry("BR"), "BRL");
            assert.equal(cc.getDefaultCurrencyForCountry("KW"), "KWD");

            // Multi-currency countries
            assert.ok(cc.getCurrenciesForCountry("BT").includes("INR"));
            assert.ok(cc.getCurrenciesForCountry("PA").includes("USD"));
            assert.ok(cc.getCurrenciesForCountry("AE").includes("AED"));
            assert.ok(cc.getCurrenciesForCountry("AE").includes("USD"));

            // Administrative terminology
            assert.equal(cc.getRegionLabelForCountry("JP"), "Prefecture");
            assert.equal(cc.getRegionLabelForCountry("AE"), "Emirate");
            assert.equal(cc.getRegionLabelForCountry("CA"), "Province / Territory");
        });
    });

    describe("Backend location hierarchy validation", () => {
        it("accepts all 6 global reference paths and enriches canonical names", () => {
            const cases = [
                { countryCode: "IN", region: "Tamil Nadu", city: "Coimbatore", expectedCode: "25" },
                { countryCode: "IN", region: "Rajasthan", city: "Jaipur", expectedCode: "24" },
                { countryCode: "US", region: "California", city: "Los Angeles", expectedCode: "CA" },
                { countryCode: "AE", region: "Dubai", city: "Dubai", expectedCode: "03" },
                { countryCode: "JP", region: "Tokyo", city: "Tokyo", expectedCode: "40" },
                { countryCode: "AU", region: "Victoria", city: "Melbourne", expectedCode: "07" }
            ];

            for (const c of cases) {
                const res = validateLocationHierarchy(normalizeLocationFields(c));
                assert.equal(res.valid, true, `Expected valid for ${c.countryCode} / ${c.region}`);
                assert.equal(res.location.regionCode, c.expectedCode);
                assert.ok(res.location.country);
            }
        });

        it("rejects incompatible country/region combinations and unknown countries", () => {
            const bad1 = validateLocationHierarchy(
                normalizeLocationFields({ countryCode: "US", region: "Tamil Nadu", city: "Chennai" })
            );
            assert.equal(bad1.valid, false);
            assert.equal(bad1.field, "region");

            const bad2 = validateLocationHierarchy(
                normalizeLocationFields({ countryCode: "IN", region: "California", city: "Los Angeles" })
            );
            assert.equal(bad2.valid, false);
            assert.equal(bad2.field, "region");

            const bad3 = validateLocationHierarchy(
                normalizeLocationFields({ countryCode: "ZZ", city: "Nowhere" })
            );
            assert.equal(bad3.valid, false);
            assert.equal(bad3.field, "countryCode");
        });

        it("supports legacy payloads without countryCode or region and direct cities", () => {
            const legacy = validateLocationHierarchy(normalizeLocationFields({ city: "Chennai" }));
            assert.equal(legacy.valid, true);
            assert.equal(legacy.location.city, "Chennai");

            const sg = loadCountryData("SG");
            assert.ok(sg);
            assert.ok(Array.isArray(sg.cities._direct) || sg.regions.length > 0);
        });

        it("validates international phone numbers via backend helper", () => {
            const uk = normalizePhoneNumber("+44 7911 123456", { allowLegacy: false });
            assert.equal(uk.valid, true);
            assert.equal(uk.normalized, "+447911123456");

            const jp = normalizePhoneNumber("+81 90-1234-5678", { allowLegacy: false });
            assert.equal(jp.valid, true);
            assert.equal(jp.normalized, "+819012345678");
        });
    });

    describe("API registration, listing update currency preservation & filtering", () => {
        it("rejects incompatible region during registration and saves valid hierarchy", async () => {
            const badRes = await request(app)
                .post("/api/auth/register")
                .send({
                    name: "Bad Location User",
                    email: "badloc@example.com",
                    password: "StrongPassword@123",
                    phone: "+14155550123",
                    countryCode: "US",
                    region: "Tamil Nadu",
                    city: "Los Angeles"
                });
            assert.equal(badRes.status, 400);

            const goodRes = await request(app)
                .post("/api/auth/register")
                .send({
                    name: "Valid Global User",
                    email: "validloc@example.com",
                    password: "StrongPassword@123",
                    phone: "+919876543210",
                    countryCode: "IN",
                    region: "Tamil Nadu",
                    regionCode: "25",
                    city: "Coimbatore",
                    cityId: "IN:25:coimbatore"
                });
            assert.equal(goodRes.status, 201);

            const saved = await userModel.findOne({ email: "validloc@example.com" });
            assert.equal(saved.countryCode, "IN");
            assert.equal(saved.region, "Tamil Nadu");
            assert.equal(saved.regionCode, "25");
            assert.equal(saved.city, "Coimbatore");
            assert.equal(saved.cityId, "IN:25:coimbatore");
        });

        it("preserves existing listing currency when editing location without passing currency", async () => {
            const owner = await seedUser();
            const token = makeToken(owner);
            const salePet = await seedPet(owner._id, {
                listingType: "SALE",
                price: 15000,
                currency: "INR",
                city: "Jaipur",
                region: "Rajasthan",
                regionCode: "24",
                country: "India",
                countryCode: "IN"
            });

            const res = await request(app)
                .put(`/api/pets/${salePet._id}`)
                .set("Authorization", `Bearer ${token}`)
                .field("city", "Coimbatore")
                .field("region", "Tamil Nadu")
                .field("regionCode", "25")
                .field("countryCode", "IN");

            assert.equal(res.status, 200);
            assert.equal(res.body.pet.currency, "INR");
            assert.equal(res.body.pet.price, 15000);
            assert.equal(res.body.pet.region, "Tamil Nadu");
            assert.equal(res.body.pet.regionCode, "25");
        });

        it("filters by countryCode, region, regionCode, and city before pagination with accurate counts", async () => {
            const owner = await seedUser();

            // 12 listings in India / Tamil Nadu / Coimbatore
            const tnBatch = [];
            for (let i = 1; i <= 12; i += 1) {
                tnBatch.push(
                    seedPet(owner._id, {
                        name: `TN Pet ${i}`,
                        countryCode: "IN",
                        country: "India",
                        region: "Tamil Nadu",
                        regionCode: "25",
                        city: "Coimbatore"
                    })
                );
            }
            // 3 listings in India / Rajasthan / Jaipur
            const rjBatch = [];
            for (let i = 1; i <= 3; i += 1) {
                rjBatch.push(
                    seedPet(owner._id, {
                        name: `RJ Pet ${i}`,
                        countryCode: "IN",
                        country: "India",
                        region: "Rajasthan",
                        regionCode: "24",
                        city: "Jaipur"
                    })
                );
            }
            // 2 legacy listings without region or countryCode
            const legacyBatch = [
                seedPet(owner._id, {
                    name: "Legacy Pet 1",
                    city: "Madurai",
                    region: undefined,
                    regionCode: undefined,
                    country: undefined,
                    countryCode: undefined
                }),
                seedPet(owner._id, {
                    name: "Legacy Pet 2",
                    city: "Salem",
                    region: undefined,
                    regionCode: undefined,
                    country: undefined,
                    countryCode: undefined
                })
            ];
            await Promise.all([...tnBatch, ...rjBatch, ...legacyBatch]);

            // Country-only filter
            const inRes = await request(app).get("/api/pets?countryCode=IN");
            assert.equal(inRes.status, 200);
            assert.equal(inRes.body.totalPets, 15);
            assert.equal(inRes.body.totalPages, 2);
            assert.equal(inRes.body.pets.length, 10);

            // Region filter (Tamil Nadu) page 1 & page 2
            const tnPage1 = await request(app).get("/api/pets?countryCode=IN&region=Tamil%20Nadu&page=1");
            assert.equal(tnPage1.status, 200);
            assert.equal(tnPage1.body.totalPets, 12);
            assert.equal(tnPage1.body.totalPages, 2);
            assert.equal(tnPage1.body.pets.length, 10);

            const tnPage2 = await request(app).get("/api/pets?countryCode=IN&regionCode=25&page=2");
            assert.equal(tnPage2.status, 200);
            assert.equal(tnPage2.body.totalPets, 12);
            assert.equal(tnPage2.body.pets.length, 2);

            // City filter (Jaipur)
            const rjRes = await request(app).get("/api/pets?countryCode=IN&region=Rajasthan&city=Jaipur");
            assert.equal(rjRes.status, 200);
            assert.equal(rjRes.body.totalPets, 3);
            assert.equal(rjRes.body.pets.length, 3);

            // Unfiltered total includes legacy records
            const allRes = await request(app).get("/api/pets");
            assert.equal(allRes.status, 200);
            assert.equal(allRes.body.totalPets, 17);
        });
    });
});
