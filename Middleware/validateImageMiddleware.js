const validateImageMiddleware = async (req, res, next) => {
    try {
        if (!req.files || req.files.length === 0) {
            return next();
        }

        const { fileTypeFromBuffer } = await import("file-type");

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        for (const file of req.files) {
            const detectedType = await fileTypeFromBuffer(file.buffer);
            // Check the actual file contents
            if (!detectedType || !allowedTypes.includes(detectedType.mime)) {
                return res.status(400).send({
                    message: "Only genuine JPG, PNG and WEBP images are allowed"
                });
            }

            // Check whether the declared MIME type matches
            // the detected MIME type
            if (file.mimetype !== detectedType.mime) {
                return res.status(400).send({
                    message: "Image file type does not match its content"
                });
            }
        }

        return next();
    }
    catch (error) {
        console.error("Image validation failed:", error);

        return res.status(500).send({
            message: "Image validation failed"
        });
    }
};

module.exports = validateImageMiddleware;
