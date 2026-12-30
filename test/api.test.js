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
});
