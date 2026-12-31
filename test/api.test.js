const { describe, it, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");

// Set dummy secrets before requiring app / controllers
process.env.JWT_CODE = "test-jwt-secret-key-do-not-use-in-prod";
process.env.JWT_EXPIRES_IN = "1h";
process.env.IMAGEKIT_PRIVATE_KEY = "dummy_imagekit_private_key";

const app = require("../app");
const userModel = require("../Model/userSchema");
const petModel = require("../Model/petSchema");
const favoriteModel = require("../Model/favoritesSchema");
const adoptionModel = require("../Model/adoptionSchema");
const conversationModel = require("../Model/conversationSchema");
const messageModel = require("../Model/messageSchema");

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
        email: `user-${suffix}@example.com`,
        password: dummyPasswordHash,
        phone: String(Math.floor(7000000000 + Math.random() * 2999999999)),
        city: "Chennai",
        role: "USER",
        isBlocked: false,
        tokenVersion: 0,
        ...overrides
    });
};

const seedPet = async (ownerId, overrides = {}) =>
    petModel.create({
        owner: ownerId,
        name: "Buddy",
        species: "DOG",
        breed: "Beagle",
        gender: "MALE",
        description: "Friendly playful beagle looking for a home.",
        city: "Chennai",
        ageMonths: 12,
        listingType: "ADOPTION",
        images: [{ url: "https://example.com/buddy.jpg", fileId: "dummy-file-id" }],
        status: "APPROVED",
        ...overrides
    });

describe("Petnook API fixes", () => {
    before(async () => {
        mongoServer = await MongoMemoryServer.create({
            instance: { launchTimeout: 60000 }
        });
        await mongoose.connect(mongoServer.getUri());
        dummyPasswordHash = await bcrypt.hash("StrongPass@123", 4);

        // Ensure unique and partial unique indexes are built before tests run
        await Promise.all([
            userModel.init(),
            petModel.init(),
            favoriteModel.init(),
            adoptionModel.init(),
            conversationModel.init(),
            messageModel.init()
        ]);
    });

    after(async () => {
        await mongoose.disconnect();
        if (mongoServer) {
            await mongoServer.stop();
        }
    });

    beforeEach(async () => {
        await Promise.all([
            userModel.deleteMany({}),
            petModel.deleteMany({}),
            favoriteModel.deleteMany({}),
            adoptionModel.deleteMany({}),
            conversationModel.deleteMany({}),
            messageModel.deleteMany({})
        ]);
    });

    describe("1. Reports & rejectionReason visibility", () => {
        it("excludes reports and rejectionReason from public endpoints, excludes reports from owner endpoints, keeps reports for admin, and prevents duplicate reports", async () => {
            const owner = await seedUser({ name: "Owner" });
            const reporter = await seedUser({ name: "Reporter" });
            const admin = await seedUser({ name: "Admin", role: "ADMIN" });

            const pet = await seedPet(owner._id, {
                status: "APPROVED",
                rejectionReason: "Internal note",
                reports: [{ reportedBy: reporter._id, reason: "Suspicious listing" }]
            });

            // Public list (GetPets)
            const listRes = await request(app).get("/api/pets");
            assert.equal(listRes.status, 200);
            assert.equal(listRes.body.pets.length, 1);
            assert.equal("reports" in listRes.body.pets[0], false);
            assert.equal("rejectionReason" in listRes.body.pets[0], false);

            // Public detail (GetPetById)
            const detailRes = await request(app).get(`/api/pets/${pet._id}`);
            assert.equal(detailRes.status, 200);
            assert.equal("reports" in detailRes.body.pet, false);
            assert.equal("rejectionReason" in detailRes.body.pet, false);

            // Owner's listings (GetListedPets)
            const ownerToken = makeToken(owner);
            const myPetsRes = await request(app)
                .get("/api/users/me/pets")
                .set("Authorization", `Bearer ${ownerToken}`);
            assert.equal(myPetsRes.status, 200);
            assert.equal("reports" in myPetsRes.body.pets[0], false);
            assert.equal(myPetsRes.body.pets[0].rejectionReason, "Internal note");

            // UpdatePet
            const updateRes = await request(app)
                .put(`/api/pets/${pet._id}`)
                .set("Authorization", `Bearer ${ownerToken}`)
                .send({ name: "Buddy Updated" });
            assert.equal(updateRes.status, 200);
            assert.equal("reports" in updateRes.body.pet, false);

            // ClosePetListing
            const closeRes = await request(app)
                .patch(`/api/pets/${pet._id}/status`)
                .set("Authorization", `Bearer ${ownerToken}`);
            assert.equal(closeRes.status, 200);
            assert.equal("reports" in closeRes.body.pet, false);

            // Admin GetReports still returns reports
            const adminToken = makeToken(admin);
            const adminReportsRes = await request(app)
                .get("/api/admin/reports")
                .set("Authorization", `Bearer ${adminToken}`);
            assert.equal(adminReportsRes.status, 200);
            assert.equal(adminReportsRes.body.pets.length, 1);
            assert.equal(adminReportsRes.body.pets[0].reports.length, 1);
            assert.equal(adminReportsRes.body.pets[0].reports[0].reason, "Suspicious listing");

            // Admin GetAdminPets still returns reports
            const adminPetsRes = await request(app)
                .get("/api/admin/pets?status=ALL")
                .set("Authorization", `Bearer ${adminToken}`);
            assert.equal(adminPetsRes.status, 200);
            assert.equal(adminPetsRes.body.pets[0].reports.length, 1);

            // Duplicate-report prevention still works on an approved listing
            const pet2 = await seedPet(owner._id, { status: "APPROVED" });
            const reporterToken = makeToken(reporter);
            const firstReport = await request(app)
                .post(`/api/pets/${pet2._id}/report`)
                .set("Authorization", `Bearer ${reporterToken}`)
                .send({ reason: "Fake listing" });
            assert.equal(firstReport.status, 201);

            const secondReport = await request(app)
                .post(`/api/pets/${pet2._id}/report`)
                .set("Authorization", `Bearer ${reporterToken}`)
                .send({ reason: "Still fake" });
            assert.equal(secondReport.status, 409);
        });
    });

    describe("2. Registration error handling", () => {
        it("returns 409 for duplicate email or phone, naming the field", async () => {
            await seedUser({
                email: "dup@example.com",
                phone: "9876543210"
            });

            const dupEmailRes = await request(app)
                .post("/api/auth/register")
                .send({
                    name: "Another User",
                    email: "dup@example.com",
                    password: "StrongPassword@1",
                    phone: "9123456789",
                    city: "Chennai"
                });
            assert.equal(dupEmailRes.status, 409);
            assert.match(dupEmailRes.body.message, /email/i);

            const dupPhoneRes = await request(app)
                .post("/api/auth/register")
                .send({
                    name: "Third User",
                    email: "third@example.com",
                    password: "StrongPassword@1",
                    phone: "9876543210",
                    city: "Chennai"
                });
            assert.equal(dupPhoneRes.status, 409);
            assert.match(dupPhoneRes.body.message, /phone/i);
        });

        it("returns 400 with field errors for ValidationError", async () => {
            const res = await request(app)
                .post("/api/auth/register")
                .send({
                    name: "A",
                    email: "not-an-email",
                    password: "StrongPassword@1",
                    phone: "123",
                    city: "X"
                });
            assert.equal(res.status, 400);
            assert.ok(Array.isArray(res.body.errors));
            assert.ok(res.body.errors.length >= 1);
            const fields = res.body.errors.map((e) => e.field);
            assert.ok(fields.includes("email"));
            assert.ok(fields.includes("phone"));
        });
    });

    describe("3. Duplicate favorites", () => {
        it("enforces unique { user, pet } index and returns 409 on duplicate add", async () => {
            const owner = await seedUser();
            const user = await seedUser();
            const pet = await seedPet(owner._id);
            const token = makeToken(user);

            const first = await request(app)
                .post(`/api/favorites/${pet._id}`)
                .set("Authorization", `Bearer ${token}`);
            assert.equal(first.status, 201);

            const second = await request(app)
                .post(`/api/favorites/${pet._id}`)
                .set("Authorization", `Bearer ${token}`);
            assert.equal(second.status, 409);

            // Direct model insert also violates unique index
            await assert.rejects(
                () => favoriteModel.create({ user: user._id, pet: pet._id }),
                (err) => err.code === 11000
            );
        });
    });

    describe("4. Multiple approvals & closing/removing listings", () => {
        it("allows only one APPROVED application per pet even concurrently", async () => {
            const owner = await seedUser();
            const applicant1 = await seedUser();
            const applicant2 = await seedUser();
            const pet = await seedPet(owner._id);
            const ownerToken = makeToken(owner);

            const app1 = await adoptionModel.create({
                pet: pet._id,
                applicant: applicant1._id,
                applicationType: "ADOPTION",
                message: "I love dogs very much",
                housingType: "House",
                contactPhone: "9876543211",
                hasOtherPets: false,
                status: "PENDING"
            });

            const app2 = await adoptionModel.create({
                pet: pet._id,
                applicant: applicant2._id,
                applicationType: "ADOPTION",
                message: "I have a big yard",
                housingType: "House",
                contactPhone: "9876543212",
                hasOtherPets: false,
                status: "PENDING"
            });

            const [res1, res2] = await Promise.all([
                request(app)
                    .patch(`/api/applications/${app1._id}/status`)
                    .set("Authorization", `Bearer ${ownerToken}`)
                    .send({ status: "APPROVED" }),
                request(app)
                    .patch(`/api/applications/${app2._id}/status`)
                    .set("Authorization", `Bearer ${ownerToken}`)
                    .send({ status: "APPROVED" })
            ]);

            const statuses = [res1.status, res2.status].sort((a, b) => a - b);
            assert.deepEqual(statuses, [200, 409]);

            const approvedCount = await adoptionModel.countDocuments({
                pet: pet._id,
                status: "APPROVED"
            });
            assert.equal(approvedCount, 1);
        });

        it("rejects PENDING applications when listing is closed or removed by owner or admin", async () => {
            const owner = await seedUser();
            const applicant1 = await seedUser();
            const applicant2 = await seedUser();
            const applicant3 = await seedUser();
            const admin = await seedUser({ role: "ADMIN" });

            const petClose = await seedPet(owner._id);
            const petOwnerDelete = await seedPet(owner._id);
            const petAdminRemove = await seedPet(owner._id);

            await adoptionModel.create([
                {
                    pet: petClose._id,
                    applicant: applicant1._id,
                    applicationType: "ADOPTION",
                    message: "Interested in pet 1",
                    housingType: "Apartment",
                    contactPhone: "9876500001",
                    hasOtherPets: false,
                    status: "PENDING"
                },
                {
                    pet: petOwnerDelete._id,
                    applicant: applicant2._id,
                    applicationType: "ADOPTION",
                    message: "Interested in pet 2",
                    housingType: "Apartment",
                    contactPhone: "9876500002",
                    hasOtherPets: false,
                    status: "PENDING"
                },
                {
                    pet: petAdminRemove._id,
                    applicant: applicant3._id,
                    applicationType: "ADOPTION",
                    message: "Interested in pet 3",
                    housingType: "Apartment",
                    contactPhone: "9876500003",
                    hasOtherPets: false,
                    status: "PENDING"
                }
            ]);

            const ownerToken = makeToken(owner);
            const adminToken = makeToken(admin);

            const closeRes = await request(app)
                .patch(`/api/pets/${petClose._id}/status`)
                .set("Authorization", `Bearer ${ownerToken}`);
            assert.equal(closeRes.status, 200);

            const deleteRes = await request(app)
                .delete(`/api/pets/${petOwnerDelete._id}`)
                .set("Authorization", `Bearer ${ownerToken}`);
            assert.equal(deleteRes.status, 200);

            const adminRemoveRes = await request(app)
                .delete(`/api/admin/pets/${petAdminRemove._id}`)
                .set("Authorization", `Bearer ${adminToken}`);
            assert.equal(adminRemoveRes.status, 200);

            const apps = await adoptionModel.find({});
            assert.equal(apps.length, 3);
            for (const a of apps) {
                assert.equal(a.status, "REJECTED");
            }
        });
    });

    describe("5. Blocked users", () => {
        it("hides blocked owners' listings from browse/detail/favorites, refuses new applications/favorites/conversations, keeps totals and pagination accurate, and restores on unblock", async () => {
            const blockedOwner = await seedUser({ isBlocked: true });
            const activeOwner = await seedUser({ isBlocked: false });
            const buyer = await seedUser();
            const buyerToken = makeToken(buyer);

            const blockedPet = await seedPet(blockedOwner._id, { name: "Hidden Pet" });
            // Seed 11 active pets so pagination spans 2 pages
            const activePets = [];
            for (let i = 0; i < 11; i++) {
                activePets.push(
                    await seedPet(activeOwner._id, { name: `Active Pet ${i + 1}` })
                );
            }

            // Pre-seed favorite on blockedPet
            await favoriteModel.create({ user: buyer._id, pet: blockedPet._id });

            // Browse page 1: must return 10 active pets and totalPets = 11 (not 12)
            const page1 = await request(app).get("/api/pets?page=1");
            assert.equal(page1.status, 200);
            assert.equal(page1.body.pets.length, 10);
            assert.equal(page1.body.totalPets, 11);
            assert.equal(page1.body.totalPages, 2);
            assert.equal(
                page1.body.pets.some((p) => p._id === blockedPet._id.toString()),
                false
            );

            // Browse page 2: must return remaining 1 active pet
            const page2 = await request(app).get("/api/pets?page=2");
            assert.equal(page2.status, 200);
            assert.equal(page2.body.pets.length, 1);
            assert.equal(page2.body.totalPets, 11);

            // Detail returns 404
            const detailRes = await request(app).get(`/api/pets/${blockedPet._id}`);
            assert.equal(detailRes.status, 404);

            // Favorites hides blockedPet
            const favList = await request(app)
                .get("/api/favorites")
                .set("Authorization", `Bearer ${buyerToken}`);
            assert.equal(favList.status, 200);
            assert.equal(favList.body.totalFavorites, 0);

            // Adding a new favorite on blockedPet is refused
            const otherBuyer = await seedUser();
            const otherBuyerToken = makeToken(otherBuyer);
            const addFavRes = await request(app)
                .post(`/api/favorites/${blockedPet._id}`)
                .set("Authorization", `Bearer ${otherBuyerToken}`);
            assert.equal(addFavRes.status, 403);

            // Applying on blockedPet is refused
            const applyRes = await request(app)
                .post(`/api/pets/${blockedPet._id}/applications`)
                .set("Authorization", `Bearer ${buyerToken}`)
                .send({
                    message: "Hello I want to adopt",
                    housingType: "House",
                    contactPhone: "9876543210",
                    hasOtherPets: false
                });
            assert.equal(applyRes.status, 403);

            // Starting a new conversation on blockedPet is refused
            const convRes = await request(app)
                .post("/api/conversations")
                .set("Authorization", `Bearer ${buyerToken}`)
                .send({ listingId: blockedPet._id.toString() });
            assert.equal(convRes.status, 403);

            // Unblocking restores the listing without altering its status
            await userModel.findByIdAndUpdate(blockedOwner._id, { isBlocked: false });
            const restoredDetail = await request(app).get(`/api/pets/${blockedPet._id}`);
            assert.equal(restoredDetail.status, 200);
            assert.equal(restoredDetail.body.pet.status, "APPROVED");

            const restoredList = await request(app).get("/api/pets?page=1");
            assert.equal(restoredList.body.totalPets, 12);
        });

        it("returns 403 on SendMessage when the other participant is blocked while keeping history readable", async () => {
            const owner = await seedUser({ isBlocked: false });
            const buyer = await seedUser({ isBlocked: false });
            const pet = await seedPet(owner._id);

            const conv = await conversationModel.create({
                listing: pet._id,
                buyer: buyer._id,
                seller: owner._id,
                lastMessagePreview: "Hi there!",
                lastMessageAt: new Date(),
                status: "ACTIVE"
            });

            await messageModel.create({
                conversation: conv._id,
                sender: buyer._id,
                content: "Hi there!",
                messageType: "TEXT"
            });

            // Block the owner
            await userModel.findByIdAndUpdate(owner._id, { isBlocked: true });

            const buyerToken = makeToken(buyer);

            // Existing history remains readable
            const historyRes = await request(app)
                .get(`/api/conversations/${conv._id}/messages`)
                .set("Authorization", `Bearer ${buyerToken}`);
            assert.equal(historyRes.status, 200);
            assert.equal(historyRes.body.messages.length, 1);
            assert.equal(historyRes.body.messages[0].content, "Hi there!");

            // Sending a new message returns 403
            const sendRes = await request(app)
                .post(`/api/conversations/${conv._id}/messages`)
                .set("Authorization", `Bearer ${buyerToken}`)
                .send({ content: "Are you still there?" });
            assert.equal(sendRes.status, 403);
        });
    });

    describe("7. GetPetById invalid ID", () => {
        it("returns 400 for an invalid ObjectId", async () => {
            const res = await request(app).get("/api/pets/not-a-valid-id");
            assert.equal(res.status, 400);
        });
    });

    describe("10. WITHDRAWN applicant reapply", () => {
        it("updates the WITHDRAWN record with new details, recalculates applicationType from current listing, and sets status to PENDING", async () => {
            const owner = await seedUser();
            const applicant = await seedUser();
            const pet = await seedPet(owner._id, { listingType: "ADOPTION" });

            const original = await adoptionModel.create({
                pet: pet._id,
                applicant: applicant._id,
                applicationType: "ADOPTION",
                message: "First try message",
                housingType: "Apartment",
                contactPhone: "9876543210",
                hasOtherPets: false,
                status: "WITHDRAWN"
            });

            // Change listing type to SALE to verify applicationType recalculation
            await petModel.findByIdAndUpdate(pet._id, {
                listingType: "SALE",
                price: 5000,
                currency: "INR"
            });

            const applicantToken = makeToken(applicant);
            const reapplyRes = await request(app)
                .post(`/api/pets/${pet._id}/applications`)
                .set("Authorization", `Bearer ${applicantToken}`)
                .send({
                    message: "Second try message",
                    housingType: "House with yard",
                    contactPhone: "9123456789",
                    hasOtherPets: true
                });

            assert.equal(reapplyRes.status, 200);
            assert.equal(reapplyRes.body.application._id, original._id.toString());
            assert.equal(reapplyRes.body.application.status, "PENDING");
            assert.equal(reapplyRes.body.application.applicationType, "SALE_INTEREST");
            assert.equal(reapplyRes.body.application.message, "Second try message");
            assert.equal(reapplyRes.body.application.housingType, "House with yard");
            assert.equal(reapplyRes.body.application.contactPhone, "9123456789");
            assert.equal(reapplyRes.body.application.hasOtherPets, true);

            // Only one document exists
            const count = await adoptionModel.countDocuments({
                pet: pet._id,
                applicant: applicant._id
            });
            assert.equal(count, 1);

            // Cannot reapply again while PENDING
            const dupRes = await request(app)
                .post(`/api/pets/${pet._id}/applications`)
                .set("Authorization", `Bearer ${applicantToken}`)
                .send({
                    message: "Third try message",
                    housingType: "House",
                    contactPhone: "9123456789",
                    hasOtherPets: false
                });
            assert.equal(dupRes.status, 409);
        });
    });

    describe("11. V3.3 International phone, currency, and location support", () => {
        it("normalizes international E.164 phone numbers and rejects invalid formats without assuming a country code", async () => {
            const validIntl = await request(app).post("/api/auth/register").send({
                name: "Global User",
                email: `global-${Date.now()}@example.com`,
                password: "Password123!",
                phone: "+44 7911 123456",
                city: "London",
                country: "United Kingdom",
                countryCode: "GB"
            });
            assert.equal(validIntl.status, 201);

            const saved = await userModel.findOne({ phone: "+447911123456" }).lean();
            assert.ok(saved);
            assert.equal(saved.countryCode, "GB");
            assert.equal(saved.city, "London");

            const invalidPhone = await request(app).post("/api/auth/register").send({
                name: "Bad Phone",
                email: `bad-${Date.now()}@example.com`,
                password: "Password123!",
                phone: "12345",
                city: "Tokyo"
            });
            assert.equal(invalidPhone.status, 400);
        });

        it("validates ISO 4217 currencies and fraction digits via Utils/currency", () => {
            const { validateCurrencyPrice, isValidCurrencyCode } = require("../Utils/currency");
            assert.equal(isValidCurrencyCode("USD"), true);
            assert.equal(isValidCurrencyCode("JPY"), true);
            assert.equal(isValidCurrencyCode("ZZZ"), false);

            assert.equal(validateCurrencyPrice(100, "USD").valid, true);
            assert.equal(validateCurrencyPrice(100.55, "USD").valid, true);
            assert.equal(validateCurrencyPrice(5000, "JPY").valid, true);
            assert.equal(validateCurrencyPrice(5000.5, "JPY").valid, false);
            assert.equal(validateCurrencyPrice(100, "XYZ").valid, false);
            assert.equal(validateCurrencyPrice(100, "").valid, false);
        });

        it("filters public pets by countryCode and city case-insensitively", async () => {
            const owner = await seedUser();
            await seedPet(owner._id, {
                name: "LondonPup",
                city: "London",
                country: "United Kingdom",
                countryCode: "GB"
            });
            await seedPet(owner._id, {
                name: "OntarioPup",
                city: "London",
                country: "Canada",
                countryCode: "CA"
            });

            const gbRes = await request(app).get("/api/pets?city=london&countryCode=GB");
            assert.equal(gbRes.status, 200);
            assert.equal(gbRes.body.totalPets, 1);
            assert.equal(gbRes.body.pets[0].name, "LondonPup");
        });
    });

    describe("12. V3.3 Admin server-side pagination, analytics & applications monitoring", () => {
        it("paginates >10 listings per status, supports sorting, and searches by owner name", async () => {
            const admin = await seedUser({ role: "ADMIN" });
            const adminToken = makeToken(admin);
            const owner = await seedUser({ name: "UniqueOwnerXYZ" });

            for (let i = 0; i < 12; i += 1) {
                await seedPet(owner._id, {
                    name: `PagedPet-${String(i).padStart(2, "0")}`,
                    status: "APPROVED"
                });
            }

            const p1 = await request(app)
                .get("/api/admin/pets?status=APPROVED&page=1&limit=10&sort=name")
                .set("Authorization", `Bearer ${adminToken}`);
            assert.equal(p1.status, 200);
            assert.ok(p1.body.totalPets >= 12);
            assert.equal(p1.body.pets.length, 10);
            assert.ok(p1.body.totalPages >= 2);

            const p2 = await request(app)
                .get("/api/admin/pets?status=APPROVED&page=2&limit=10&sort=name")
                .set("Authorization", `Bearer ${adminToken}`);
            assert.equal(p2.status, 200);
            assert.ok(p2.body.pets.length >= 2);

            const ownerSearch = await request(app)
                .get("/api/admin/pets?status=ALL&q=UniqueOwnerXYZ")
                .set("Authorization", `Bearer ${adminToken}`);
            assert.equal(ownerSearch.status, 200);
            assert.equal(ownerSearch.body.totalPets, 12);
        });

        it("returns accurate analytics overview, UTC activity, and masked applications for admins", async () => {
            const admin = await seedUser({ role: "ADMIN" });
            const adminToken = makeToken(admin);
            const owner = await seedUser();
            const applicant = await seedUser();
            const pet = await seedPet(owner._id, { status: "APPROVED" });

            await adoptionModel.create({
                pet: pet._id,
                applicant: applicant._id,
                applicationType: "ADOPTION",
                message: "Looking forward to adopting!",
                housingType: "House",
                contactPhone: "+447911123456",
                hasOtherPets: false,
                status: "PENDING"
            });

            const ovRes = await request(app)
                .get("/api/admin/analytics/overview")
                .set("Authorization", `Bearer ${adminToken}`);
            assert.equal(ovRes.status, 200);
            assert.equal(ovRes.body.timezone, "UTC");
            assert.ok(ovRes.body.totalApplications >= 1);
            assert.ok(ovRes.body.applicationsByStatus.PENDING >= 1);

            const actRes = await request(app)
                .get("/api/admin/analytics/activity?range=30d")
                .set("Authorization", `Bearer ${adminToken}`);
            assert.equal(actRes.status, 200);
            assert.equal(actRes.body.timezone, "UTC");
            assert.ok(Array.isArray(actRes.body.users));
            assert.ok(Array.isArray(actRes.body.listings));
            assert.ok(Array.isArray(actRes.body.approvals));
            assert.ok(Array.isArray(actRes.body.reports));

            const appRes = await request(app)
                .get("/api/admin/applications?status=PENDING&applicationType=ADOPTION")
                .set("Authorization", `Bearer ${adminToken}`);
            assert.equal(appRes.status, 200);
            assert.ok(appRes.body.applications.length >= 1);
            const sample = appRes.body.applications[0];
            assert.equal(sample.contactPhone, undefined);
            assert.ok(sample.contactPhoneMasked.endsWith("3456"));
        });
    });

    describe("13. V3.3 Two-user messaging reliability & security", () => {
        it("supports full buyer-seller exchange, retry idempotency, incremental polling, archive, report, and non-participant denial", async () => {
            const seller = await seedUser();
            const buyer = await seedUser();
            const outsider = await seedUser();
            const pet = await seedPet(seller._id, { status: "APPROVED" });

            const sellerToken = makeToken(seller);
            const buyerToken = makeToken(buyer);
            const outsiderToken = makeToken(outsider);

            // Start conversation
            const startRes = await request(app)
                .post("/api/conversations")
                .set("Authorization", `Bearer ${buyerToken}`)
                .send({ listingId: pet._id.toString() });
            assert.equal(startRes.status, 201);
            const convId = startRes.body.conversation._id;

            // Duplicate start returns existing conversation
            const dupStart = await request(app)
                .post("/api/conversations")
                .set("Authorization", `Bearer ${buyerToken}`)
                .send({ listingId: pet._id.toString() });
            assert.equal(dupStart.status, 200);
            assert.equal(dupStart.body.conversation._id, convId);

            // Non-participant denied
            const deniedRes = await request(app)
                .get(`/api/conversations/${convId}/messages`)
                .set("Authorization", `Bearer ${outsiderToken}`);
            assert.equal(deniedRes.status, 403);

            // Buyer sends message with clientMessageId
            const send1 = await request(app)
                .post(`/api/conversations/${convId}/messages`)
                .set("Authorization", `Bearer ${buyerToken}`)
                .send({ content: "Hello! Is this pet available?", clientMessageId: "retry-key-1" });
            assert.equal(send1.status, 201);

            // Retry with same clientMessageId does not duplicate
            const retry1 = await request(app)
                .post(`/api/conversations/${convId}/messages`)
                .set("Authorization", `Bearer ${buyerToken}`)
                .send({ content: "Hello! Is this pet available?", clientMessageId: "retry-key-1" });
            assert.equal(retry1.status, 200);
            assert.equal(retry1.body.duplicate, true);
            assert.equal(retry1.body.message._id, send1.body.message._id);

            // Seller sees unread count = 1, marks read
            const unreadBefore = await request(app)
                .get("/api/conversations/unread-count")
                .set("Authorization", `Bearer ${sellerToken}`);
            assert.equal(unreadBefore.body.totalUnreadMessages, 1);

            const readRes = await request(app)
                .patch(`/api/conversations/${convId}/read`)
                .set("Authorization", `Bearer ${sellerToken}`);
            assert.equal(readRes.status, 200);
            assert.equal(readRes.body.unreadCount, 0);

            // Seller replies
            const firstTs = send1.body.message.createdAt;
            const replyRes = await request(app)
                .post(`/api/conversations/${convId}/messages`)
                .set("Authorization", `Bearer ${sellerToken}`)
                .send({ content: "Yes, still available!" });
            assert.equal(replyRes.status, 201);

            // Incremental polling fetches only newer message
            const incRes = await request(app)
                .get(`/api/conversations/${convId}/messages?after=${encodeURIComponent(firstTs)}`)
                .set("Authorization", `Bearer ${buyerToken}`);
            assert.equal(incRes.status, 200);
            assert.equal(incRes.body.incremental, true);
            assert.equal(incRes.body.messages.length, 1);
            assert.equal(incRes.body.messages[0].content, "Yes, still available!");

            // Archive & restore
            const archRes = await request(app)
                .patch(`/api/conversations/${convId}/archive`)
                .set("Authorization", `Bearer ${buyerToken}`)
                .send({ archived: true });
            assert.equal(archRes.status, 200);
            assert.equal(archRes.body.archived, true);

            const unarchRes = await request(app)
                .patch(`/api/conversations/${convId}/archive`)
                .set("Authorization", `Bearer ${buyerToken}`)
                .send({ archived: false });
            assert.equal(unarchRes.status, 200);
            assert.equal(unarchRes.body.archived, false);

            // Report conversation
            const repRes = await request(app)
                .post(`/api/conversations/${convId}/report`)
                .set("Authorization", `Bearer ${buyerToken}`)
                .send({ reason: "Suspicious payment request" });
            assert.equal(repRes.status, 201);
        });
    });

    describe("14. V3.3.2 S5147 NoSQL injection & KWD precision regression tests", () => {
        it("ignores MongoDB operator objects and escapes regex metacharacters on public /api/pets", async () => {
            const owner = await seedUser();
            await seedPet(owner._id, { name: "SafeApproved", status: "APPROVED", city: "Paris" });
            await seedPet(owner._id, { name: "HiddenPending", status: "PENDING", city: "Paris" });

            // Operator injection attempts should not expose PENDING listings or crash
            const opRes = await request(app).get("/api/pets?listingType[$ne]=ADOPTION&city[$ne]=Nope&q[$regex]=.*");
            assert.equal(opRes.status, 200);
            assert.ok(opRes.body.pets.every((p) => p.status === "APPROVED"));

            // Regex metacharacters are matched literally
            const regexRes = await request(app).get("/api/pets?q=.*+");
            assert.equal(regexRes.status, 200);
            assert.equal(regexRes.body.totalPets, 0);
        });

        it("ignores MongoDB operator objects on /api/admin/users and scopes /api/applications/received strictly to owner", async () => {
            const admin = await seedUser({ role: "ADMIN" });
            const adminToken = makeToken(admin);
            const ownerA = await seedUser({ name: "OwnerA" });
            const ownerB = await seedUser({ name: "OwnerB" });
            const applicant = await seedUser({ name: "ApplicantX" });

            const petA = await seedPet(ownerA._id, { status: "APPROVED" });
            const petB = await seedPet(ownerB._id, { status: "APPROVED" });

            await adoptionModel.create({
                pet: petA._id,
                applicant: applicant._id,
                applicationType: "ADOPTION",
                message: "For A",
                housingType: "House",
                contactPhone: "+447911123456",
                hasOtherPets: false
            });
            await adoptionModel.create({
                pet: petB._id,
                applicant: applicant._id,
                applicationType: "ADOPTION",
                message: "For B",
                housingType: "House",
                contactPhone: "+447911123456",
                hasOtherPets: false
            });

            const adminUsersRes = await request(app)
                .get("/api/admin/users?role[$ne]=USER&q[$ne]=x")
                .set("Authorization", `Bearer ${adminToken}`);
            assert.equal(adminUsersRes.status, 200);
            assert.ok(Array.isArray(adminUsersRes.body.users));

            const recvA = await request(app)
                .get("/api/applications/received")
                .set("Authorization", `Bearer ${makeToken(ownerA)}`);
            assert.equal(recvA.status, 200);
            assert.equal(recvA.body.applications.length, 1);
            assert.equal(recvA.body.applications[0].message, "For A");
        });

        it("validates 3-decimal KWD, 2-decimal USD, 0-decimal JPY precision and long inputs in Utils/currency", () => {
            const { validateCurrencyPrice } = require("../Utils/currency");
            assert.equal(validateCurrencyPrice("125.750", "KWD").valid, true);
            assert.equal(validateCurrencyPrice("125.123", "KWD").valid, true);
            assert.equal(validateCurrencyPrice("125.1234", "KWD").valid, false);
            assert.equal(validateCurrencyPrice("100.00", "JPY").valid, true);
            assert.equal(validateCurrencyPrice("100.5", "JPY").valid, false);
            assert.equal(validateCurrencyPrice("49.99", "USD").valid, true);
            assert.equal(validateCurrencyPrice("49.999", "USD").valid, false);
            // Very long trailing-zero string finishes instantaneously in O(n)
            const longZeros = `10.${"0".repeat(5000)}`;
            assert.equal(validateCurrencyPrice(longZeros, "USD").valid, true);
            assert.equal(validateCurrencyPrice("", "USD").valid, false);
            assert.equal(validateCurrencyPrice("-5", "USD").valid, false);
        });

        it("rejects non-primitive pagination parameters and ignores operator objects in admin endpoints", async () => {
            const admin = await seedUser({ role: "ADMIN" });
            const adminToken = makeToken(admin);

            const badPetPage = await request(app).get("/api/pets?page=1&page=2");
            assert.equal(badPetPage.status, 400);

            const badAdminPage = await request(app)
                .get("/api/admin/users?page=1&page=2")
                .set("Authorization", `Bearer ${adminToken}`);
            assert.equal(badAdminPage.status, 400);

            const badAdminLimit = await request(app)
                .get("/api/admin/users?limit=5&limit=10")
                .set("Authorization", `Bearer ${adminToken}`);
            assert.equal(badAdminLimit.status, 400);

            const adminPetsOp = await request(app)
                .get("/api/admin/pets?status=ALL&q[$ne]=x&city[$regex]=.*")
                .set("Authorization", `Bearer ${adminToken}`);
            assert.equal(adminPetsOp.status, 200);

            const adminAppsOp = await request(app)
                .get("/api/admin/applications?q[$ne]=x")
                .set("Authorization", `Bearer ${adminToken}`);
            assert.equal(adminAppsOp.status, 200);
        });

        it("refuses to execute scripts/seedSampleData.js in production or without required env", () => {
            const { spawnSync } = require("child_process");
            const path = require("path");
            const scriptPath = path.join(__dirname, "..", "scripts", "seedSampleData.js");

            const prodRun = spawnSync(process.execPath, [scriptPath], {
                env: { ...process.env, NODE_ENV: "production", SEED_SAMPLE_PASSWORD: "dummy-test-value-123" },
                encoding: "utf8"
            });
            assert.notEqual(prodRun.status, 0);
            assert.match(prodRun.stderr, /Refusing to run seedSampleData\.js/);

            const noPwdRun = spawnSync(process.execPath, [scriptPath], {
                env: { ...process.env, NODE_ENV: "development", SEED_SAMPLE_PASSWORD: "" },
                encoding: "utf8"
            });
            assert.notEqual(noPwdRun.status, 0);
            assert.match(noPwdRun.stderr, /SEED_SAMPLE_PASSWORD/);
        });
    });

    describe("15. V4.1.1 Currency-safe marketplace filtering, sorting & validation", () => {
        it("rejects price range or price sort without explicit currency and rejects invalid params", async () => {
            const r1 = await request(app).get("/api/pets?listingType=SALE&minPrice=100");
            assert.equal(r1.status, 400);
            assert.match(r1.body.message, /Choose a currency/i);

            const r2 = await request(app).get("/api/pets?listingType=SALE&sort=price_asc");
            assert.equal(r2.status, 400);
            assert.match(r2.body.message, /Choose a currency/i);

            const r3 = await request(app).get("/api/pets?listingType=SALE&currency=ZZZ");
            assert.equal(r3.status, 400);

            const r4 = await request(app).get("/api/pets?listingType=SALE&currency=USD&minPrice=-10");
            assert.equal(r4.status, 400);

            const r5 = await request(app).get("/api/pets?listingType=SALE&currency=USD&minPrice=500&maxPrice=100");
            assert.equal(r5.status, 400);

            const r6 = await request(app).get("/api/pets?listingType=SALE&sort=price_random");
            assert.equal(r6.status, 400);

            const r7 = await request(app).get("/api/pets?listingType=SALE&countryCode=INVALID");
            assert.equal(r7.status, 400);
        });

        it("isolates mixed currencies, sorts deterministically, supports ranges, and preserves legacy listings in general browsing", async () => {
            const seller = await seedUser();
            await seedPet(seller._id, {
                name: "UsdLow",
                listingType: "SALE",
                status: "APPROVED",
                price: 100,
                currency: "USD",
                countryCode: "US",
                city: "Boston"
            });
            await seedPet(seller._id, {
                name: "UsdMid",
                listingType: "SALE",
                status: "APPROVED",
                price: 250,
                currency: "USD",
                countryCode: "US",
                city: "Boston"
            });
            await seedPet(seller._id, {
                name: "UsdHigh",
                listingType: "SALE",
                status: "APPROVED",
                price: 500,
                currency: "USD",
                countryCode: "US",
                city: "Boston"
            });
            await seedPet(seller._id, {
                name: "JpyItem",
                listingType: "SALE",
                status: "APPROVED",
                price: 15000,
                currency: "JPY",
                countryCode: "JP",
                city: "Tokyo"
            });
            // Legacy listing without currency
            await seedPet(seller._id, {
                name: "LegacyUnconfirmed",
                listingType: "SALE",
                status: "APPROVED",
                price: 12200
            });

            // General browsing includes legacy listings
            const allRes = await request(app).get("/api/pets?listingType=SALE");
            assert.equal(allRes.status, 200);
            assert.ok(allRes.body.pets.some((p) => p.name === "LegacyUnconfirmed"));

            // Currency-specific filtering excludes JPY and legacy listings
            const usdAsc = await request(app).get(
                "/api/pets?listingType=SALE&currency=USD&sort=price_asc"
            );
            assert.equal(usdAsc.status, 200);
            assert.deepEqual(
                usdAsc.body.pets.map((p) => p.name),
                ["UsdLow", "UsdMid", "UsdHigh"]
            );

            // Combined range + descending sort
            const usdRange = await request(app).get(
                "/api/pets?listingType=SALE&currency=USD&minPrice=150&maxPrice=600&sort=price_desc"
            );
            assert.equal(usdRange.status, 200);
            assert.equal(usdRange.body.totalPets, 2);
            assert.deepEqual(
                usdRange.body.pets.map((p) => p.name),
                ["UsdHigh", "UsdMid"]
            );

            // Country code + currency isolation for JPY
            const jpyRes = await request(app).get(
                "/api/pets?listingType=SALE&countryCode=JP&currency=JPY"
            );
            assert.equal(jpyRes.status, 200);
            assert.equal(jpyRes.body.totalPets, 1);
            assert.equal(jpyRes.body.pets[0].name, "JpyItem");
        });
    });

    describe("16. V4.1.2 Server-side age & gender filtering across pagination", () => {
        it("rejects invalid or non-primitive age and gender parameters", async () => {
            const badAge = await request(app).get("/api/pets?age=KITTEN");
            assert.equal(badAge.status, 400);

            const badGender = await request(app).get("/api/pets?gender=UNKNOWN");
            assert.equal(badGender.status, 400);

            const arrAge = await request(app).get("/api/pets?age=YOUNG&age=ADULT");
            assert.equal(arrAge.status, 400);

            const arrGender = await request(app).get("/api/pets?gender=MALE&gender=FEMALE");
            assert.equal(arrGender.status, 400);
        });

        it("filters age and gender before pagination and returns accurate totals across pages", async () => {
            const owner = await seedUser();
            // Create 12 YOUNG FEMALE listings + 3 ADULT MALE listings
            for (let i = 1; i <= 12; i += 1) {
                await seedPet(owner._id, {
                    name: `YoungFemale${i}`,
                    status: "APPROVED",
                    listingType: "ADOPTION",
                    ageMonths: 6,
                    gender: "FEMALE"
                });
            }
            for (let i = 1; i <= 3; i += 1) {
                await seedPet(owner._id, {
                    name: `AdultMale${i}`,
                    status: "APPROVED",
                    listingType: "ADOPTION",
                    ageMonths: 36,
                    gender: "MALE"
                });
            }
            await seedPet(owner._id, {
                name: "SeniorFemale",
                status: "APPROVED",
                listingType: "ADOPTION",
                ageMonths: 84,
                gender: "FEMALE"
            });

            const p1 = await request(app).get("/api/pets?listingType=ADOPTION&age=YOUNG&gender=FEMALE&page=1");
            assert.equal(p1.status, 200);
            assert.equal(p1.body.totalPets, 12);
            assert.equal(p1.body.totalPages, 2);
            assert.equal(p1.body.pets.length, 10);

            const p2 = await request(app).get("/api/pets?listingType=ADOPTION&age=YOUNG&gender=FEMALE&page=2");
            assert.equal(p2.status, 200);
            assert.equal(p2.body.pets.length, 2);

            const adultMale = await request(app).get("/api/pets?listingType=ADOPTION&age=ADULT&gender=MALE");
            assert.equal(adultMale.status, 200);
            assert.equal(adultMale.body.totalPets, 3);

            const seniorRes = await request(app).get("/api/pets?listingType=ADOPTION&age=SENIOR");
            assert.equal(seniorRes.status, 200);
            assert.equal(seniorRes.body.totalPets, 1);
            assert.equal(seniorRes.body.pets[0].name, "SeniorFemale");
        });
    });

    describe("17. V6.0 International city & country search regression (Madrid / Spain)", () => {
        it("returns Madrid & Barcelona under countryCode=ES and Madrid under city=Madrid", async () => {
            const owner = await seedUser();
            await seedPet(owner._id, {
                name: "Shelly",
                species: "OTHER",
                breed: "Red-eared Slider Turtle",
                city: "Madrid",
                country: "Spain",
                countryCode: "ES",
                status: "APPROVED",
                listingType: "ADOPTION"
            });
            await seedPet(owner._id, {
                name: "Sky",
                species: "BIRD",
                breed: "Budgerigar",
                city: "Barcelona",
                country: "Spain",
                countryCode: "ES",
                status: "APPROVED",
                listingType: "ADOPTION"
            });
            await seedPet(owner._id, {
                name: "Luna",
                species: "CAT",
                breed: "British Shorthair",
                city: "Lisbon",
                country: "Portugal",
                countryCode: "PT",
                status: "APPROVED",
                listingType: "ADOPTION"
            });

            const madridRes = await request(app).get("/api/pets?listingType=ADOPTION&city=Madrid");
            assert.equal(madridRes.status, 200);
            assert.equal(madridRes.body.totalPets, 1);
            assert.equal(madridRes.body.pets[0].name, "Shelly");

            const spainRes = await request(app).get("/api/pets?listingType=ADOPTION&countryCode=ES");
            assert.equal(spainRes.status, 200);
            assert.equal(spainRes.body.totalPets, 2);
            const spainNames = spainRes.body.pets.map((p) => p.name).sort();
            assert.deepEqual(spainNames, ["Shelly", "Sky"]);

            const portugalRes = await request(app).get("/api/pets?listingType=ADOPTION&countryCode=PT");
            assert.equal(portugalRes.status, 200);
            assert.equal(portugalRes.body.totalPets, 1);
            assert.equal(portugalRes.body.pets[0].name, "Luna");

            const combinedRes = await request(app).get("/api/pets?listingType=ADOPTION&city=Madrid&countryCode=ES");
            assert.equal(combinedRes.status, 200);
            assert.equal(combinedRes.body.totalPets, 1);
            assert.equal(combinedRes.body.pets[0].name, "Shelly");

            const mismatchRes = await request(app).get("/api/pets?listingType=ADOPTION&city=Madrid&countryCode=PT");
            assert.equal(mismatchRes.status, 200);
            assert.equal(mismatchRes.body.totalPets, 0);
        });
    });
});
