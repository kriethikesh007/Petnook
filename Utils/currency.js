const FALLBACK_CURRENCIES = [
    "AED", "ARS", "AUD", "BDT", "BHD", "BRL", "CAD", "CHF", "CLP", "CNY",
    "COP", "CZK", "DKK", "EGP", "EUR", "GBP", "HKD", "HUF", "IDR", "ILS",
    "INR", "JPY", "KES", "KRW", "KWD", "LKR", "MXN", "MYR", "NGN", "NOK",
    "NZD", "OMR", "PEN", "PHP", "PKR", "PLN", "QAR", "RON", "RUB", "SAR",
    "SEK", "SGD", "THB", "TRY", "TWD", "UAH", "USD", "VND", "ZAR"
];

const SUPPORTED_CURRENCY_SET = new Set(
    typeof Intl !== "undefined" && typeof Intl.supportedValuesOf === "function"
        ? Intl.supportedValuesOf("currency").map((c) => c.toUpperCase())
        : FALLBACK_CURRENCIES
);

// Ensure common currencies are always present
FALLBACK_CURRENCIES.forEach((c) => SUPPORTED_CURRENCY_SET.add(c));

function isValidCurrencyCode(code) {
    if (typeof code !== "string") return false;
    const upper = code.trim().toUpperCase();
    return /^[A-Z]{3}$/.test(upper) && SUPPORTED_CURRENCY_SET.has(upper);
}

function getCurrencyFractionDigits(code) {
    const upper = String(code || "").trim().toUpperCase();
    if (!isValidCurrencyCode(upper)) return 2;
    try {
        const opts = new Intl.NumberFormat("en", {
            style: "currency",
            currency: upper
        }).resolvedOptions();
        return typeof opts.maximumFractionDigits === "number"
            ? opts.maximumFractionDigits
            : 2;
    } catch {
        return 2;
    }
}

function validateCurrencyPrice(price, currency) {
    const code = typeof currency === "string" ? currency.trim().toUpperCase() : "";
    if (!code) {
        return { valid: false, error: "Currency code is required for sale listings (e.g. USD, EUR, GBP, INR)" };
    }
    if (!isValidCurrencyCode(code)) {
        return { valid: false, error: `Unsupported ISO 4217 currency code: ${code}` };
    }

    const num = Number(price);
    if (price === "" || price === null || price === undefined || !Number.isFinite(num) || num < 0) {
        return { valid: false, error: "Price must be a non-negative number" };
    }

    const maxDecimals = getCurrencyFractionDigits(code);
    const priceStr = String(price).trim();
    if (priceStr.includes(".")) {
        const rawDecimals = priceStr.split(".")[1];
        let end = rawDecimals.length;
        while (end > 0 && rawDecimals[end - 1] === "0") {
            end -= 1;
        }
        const decimals = rawDecimals.slice(0, end);
        if (decimals.length > maxDecimals) {
            return {
                valid: false,
                error:
                    maxDecimals === 0
                        ? `${code} prices cannot include decimal places`
                        : `${code} prices support at most ${maxDecimals} decimal places`
            };
        }
    }

    return { valid: true, price: num, currency: code, maxDecimals };
}

module.exports = {
    SUPPORTED_CURRENCY_SET,
    isValidCurrencyCode,
    getCurrencyFractionDigits,
    validateCurrencyPrice
};
