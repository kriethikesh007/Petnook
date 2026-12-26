const validatePassword = (password) => {

    if (typeof password !== "string") {
        return "Password must be a string";
    }

    if (password.length < 8) {
        return "Password must contain at least 8 characters";
    }

    if (Buffer.byteLength(password, "utf8") > 72) {
        return "Password must not exceed 72 bytes";
    }

    return null;
};

module.exports = validatePassword;