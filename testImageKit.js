const imagekit = require("./Config/imagekit");
const fs = require("fs");
const path = require("path");

const testUpload = async () => {
    try {
        const folderPath = "./uploads/pets";
        const files = fs.readdirSync(folderPath);

        if (files.length === 0) {
            console.log("No test images found in uploads/pets");
            return;
        }

        const filePath = path.join(folderPath, files[0]);

        const result = await imagekit.files.upload({
            file: fs.createReadStream(filePath),
            fileName: `petnook-test-${Date.now()}${path.extname(filePath)}`,
            folder: "/petnook-test"
        });

        console.log("ImageKit upload successful!");
        console.log("URL:", result.url);
        console.log("File ID:", result.fileId);
    }
    catch (error) {
        console.log("ImageKit upload failed:");
        console.log("Error:", error.message);
        console.log("Status:", error.status);
    }
};

testUpload();
