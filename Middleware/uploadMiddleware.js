const multer = require("multer");

const storage = multer.memoryStorage();

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 1 * 1024 * 1024,
        files: 5
    }
});

module.exports = upload;