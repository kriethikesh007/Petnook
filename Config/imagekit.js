const ImageKit = require("@imagekit/nodejs");
require("dotenv").config();

//Create an Client for ImageKit
const imagekit = new ImageKit({
    privateKey: process.env.IMAGEKIT_PRIVATE_KEY
})

module.exports = imagekit;