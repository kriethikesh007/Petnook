const { parsePhoneNumberFromString } = require("libphonenumber-js");

const LEGACY_TEN_DIGIT_REGEX = /^[0-9]{10}$/;
const E164_REGEX = /^\+[1-9]\d{6,14}$/;

/**
 * Validates and normalizes a phone number.
 * - Accepts valid international numbers (e.g. "+44 7911 123456", "+1-415-555-2671")
 *   and normalizes them to strict E.164 format.
 * - Preserves legacy 10-digit numbers when `allowLegacy` is true (never guesses a country code).
 */
function normalizePhoneNumber(rawPhone, { allowLegacy = true } = {}) {
    if (typeof rawPhone !== "string") {
        return { valid: false, error: "Phone number must be a string" };
    }

    const trimmed = rawPhone.trim();
    if (!trimmed) {
        return { valid: false, error: "Contact phone is missing" };
    }

    // International format starting with '+'
    if (trimmed.startsWith("+")) {
        const parsed = parsePhoneNumberFromString(trimmed);
        if (parsed && parsed.isPossible() && E164_REGEX.test(parsed.number)) {
            return {
                valid: true,
                normalized: parsed.number,
                format: "E164",
                country: parsed.country || null
            };
        }

        // Compact fallback check for valid E.164-like digits
        const compact = trimmed.replace(/[\s\-().]/g, "");
        if (E164_REGEX.test(compact)) {
            return {
                valid: true,
                normalized: compact,
                format: "E164",
                country: null
            };
        }

        return {
            valid: false,
            error: "Enter a valid international phone number in E.164 format (e.g. +447911123456)"
        };
    }

    // Legacy 10-digit support without silently assuming any country code
    const digitsOnly = trimmed.replace(/[\s\-().]/g, "");
    if (allowLegacy && LEGACY_TEN_DIGIT_REGEX.test(digitsOnly)) {
        return {
            valid: true,
            normalized: digitsOnly,
            format: "LEGACY_10_DIGIT",
            country: null
        };
    }

    return {
        valid: false,
        error: "Enter a valid international phone number including country code (e.g. +447911123456)"
    };
}

function isValidStoredPhone(phone) {
    if (typeof phone !== "string") return false;
    const trimmed = phone.trim();
    return E164_REGEX.test(trimmed) || LEGACY_TEN_DIGIT_REGEX.test(trimmed);
}

module.exports = {
    normalizePhoneNumber,
    isValidStoredPhone,
    E164_REGEX,
    LEGACY_TEN_DIGIT_REGEX
};
