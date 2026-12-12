require("dotenv").config({ path: ".env" });
require("dotenv").config({ path: "env.save", override: false });

const path = require("path");
const express = require("express");
const axios = require("axios");
const cors = require("cors");

const app = express();

const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const FLW_TOKEN_URL =
  "https://idp.flutterwave.com/realms/flutterwave/protocol/openid-connect/token";

const FLW_PAYMENT_URL =
  "https://api.flutterwave.com/v3/payments";

const FLW_CHARGE_URL =
  "https://api.flutterwave.com/v3/charges";

const FLW_VALIDATE_URL =
  "https://api.flutterwave.com/v3/validate-charge";

let accessToken = null;
let tokenExpiresAt = 0;

const FLW_SECRET_KEY = process.env.FLW_SECRET_KEY;


// ==========================================
// HOME TEST
// ==========================================

app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "SUWA DATA backend is running"
    });
});


// ==========================================
// GET FLUTTERWAVE ACCESS TOKEN
// ==========================================

async function getFlutterwaveToken() {

    if (
        accessToken &&
        Date.now() < tokenExpiresAt - 60000
    ) {
        return accessToken;
    }

    const params = new URLSearchParams();

    params.append(
        "client_id",
        process.env.FLW_CLIENT_ID
    );

    params.append(
        "client_secret",
        process.env.FLW_CLIENT_SECRET
    );

    params.append(
        "grant_type",
        "client_credentials"
    );

    const response = await axios.post(
        FLW_TOKEN_URL,
        params.toString(),
        {
            headers: {
                "Content-Type":
                    "application/x-www-form-urlencoded"
            }
        }
    );

    accessToken = response.data.access_token;

    tokenExpiresAt =
        Date.now() +
        response.data.expires_in * 1000;

    return accessToken;
}


// ==========================================
// FLUTTERWAVE TEST
// ==========================================

app.get(
    "/api/flutterwave/test",
    async (req, res) => {

        try {

            const token =
                await getFlutterwaveToken();

            res.json({
                success: true,
                message:
                    "Flutterwave authentication successful",
                tokenReceived: Boolean(token)
            });

        } catch (error) {

            console.error(
                "Flutterwave authentication error:",
                error.response?.data ||
                error.message
            );

            res.status(500).json({
                success: false,
                message:
                    "Flutterwave authentication failed",
                error:
                    error.response?.data ||
                    error.message
            });
        }
    }
);


// ==========================================
// FLUTTERWAVE WALLET TOP-UP INITIATION
// ==========================================

app.post("/api/wallet/initialize", async (req, res) => {

    try {

        const {
            amount,
            email,
            phone,
            fullName,
            redirectUrl
        } = req.body || {};

        if (!amount || Number(amount) <= 0) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid amount."
            });
        }

        const userEmail = String(email || "").trim();
        const userPhone = String(phone || "").trim();
        const userName = String(fullName || "").trim() || "SUWA DATA User";

        if (!userEmail || !userPhone) {
            return res.status(400).json({
                success: false,
                message: "Email and phone are required for wallet funding."
            });
        }

        const normalizedAmount = Number(amount);
        const paymentUrl = redirectUrl || "http://localhost:5000/api/flutterwave/callback";
        const txRef = `SUWA-WALLET-${Date.now()}-${Math.floor(Math.random() * 100000)}`;

        if (!FLW_SECRET_KEY) {
            return res.status(500).json({
                success: false,
                message: "Flutterwave secret key is missing. Add FLW_SECRET_KEY to your environment."
            });
        }

        const response = await axios.post(
            FLW_PAYMENT_URL,
            {
                tx_ref: txRef,
                amount: normalizedAmount,
                currency: "NGN",
                payment_options: "card,banktransfer,ussd",
                redirect_url: paymentUrl,
                customer: {
                    email: userEmail,
                    phonenumber: userPhone,
                    name: userName
                },
                customizations: {
                    title: "SUWA DATA Wallet Funding",
                    description: "Top up your SUWA DATA wallet balance",
                    logo: "https://example.com/logo.png"
                }
            },
            {
                headers: {
                    Authorization: `Bearer ${FLW_SECRET_KEY}`,
                    "Content-Type": "application/json",
                    Accept: "application/json"
                }
            }
        );

        return res.json({
            success: true,
            message: "Flutterwave payment link created successfully.",
            data: response.data.data,
            tx_ref: txRef
        });

    } catch (error) {
        console.error("Wallet initialization error:", error.response?.data || error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to initialize wallet funding.",
            error: error.response?.data || error.message
        });
    }
});

// =========================================================
// DIRECT CARD WALLET CHARGE
// =========================================================
app.post("/api/wallet/card-charge", async (req, res) => {
    try {
        if (!FLW_SECRET_KEY) {
            return res.status(500).json({ success: false, message: "Flutterwave secret key is missing" });
        }

        const { amount, email, phone, fullName, cardNumber, cvv, expiryMonth, expiryYear, pin } = req.body || {};
        const normalizedAmount = Number(amount);
        const normalizedCardNumber = String(cardNumber || "").replace(/\D/g, "");
        const normalizedCvv = String(cvv || "").replace(/\D/g, "");

        if (!Number.isFinite(normalizedAmount) || normalizedAmount <= 0) {
            return res.status(400).json({ success: false, message: "Enter a valid amount." });
        }
        if (!normalizedCardNumber || !normalizedCvv || !expiryMonth || !expiryYear) {
            return res.status(400).json({ success: false, message: "Complete all card details." });
        }

        const txRef = `SUWA-CARD-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
        const payload = {
            amount: normalizedAmount,
            currency: "NGN",
            card_number: normalizedCardNumber,
            cvv: normalizedCvv,
            expiry_month: Number(expiryMonth),
            expiry_year: Number(expiryYear),
            email: String(email || "").trim(),
            tx_ref: txRef,
            fullname: String(fullName || "SUWA DATA User").trim(),
            phone_number: String(phone || "").trim()
        };

        if (pin) payload.authorization = { mode: "pin", pin: String(pin) };

        const response = await axios.post(`${FLW_CHARGE_URL}?type=card`, payload, {
            headers: {
                Authorization: `Bearer ${FLW_SECRET_KEY}`,
                "Content-Type": "application/json",
                Accept: "application/json"
            }
        });

        const charge = response.data?.data;
        const authorization = response.data?.meta?.authorization;

        if (charge?.status === "successful") {
            const verifyResponse = await axios.get(
                `https://api.flutterwave.com/v3/transactions/${charge.id}/verify`,
                { headers: { Authorization: `Bearer ${FLW_SECRET_KEY}` } }
            );
            const transaction = verifyResponse.data?.data;

            if (transaction?.status === "successful" && transaction?.tx_ref === txRef) {
                return res.json({ success: true, status: "successful", amount: transaction.amount, tx_ref: txRef, transaction_id: transaction.id });
            }
        }

        if (charge?.status === "pending" && authorization?.mode === "otp") {
            return res.json({
                success: true,
                status: "otp_required",
                message: "A one-time password is required.",
                flw_ref: charge.flw_ref,
                tx_ref: txRef,
                processor_response: charge.processor_response
            });
        }

        return res.json({
            success: false,
            status: charge?.status || "failed",
            message: charge?.processor_response || "The card charge could not be completed.",
            tx_ref: txRef
        });
    } catch (error) {
        console.error("Card charge error:", error.response?.data || error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to process card payment.",
            error: error.response?.data || error.message
        });
    }
});

// =========================================================
// FLUTTERWAVE OTP VALIDATION
// =========================================================
app.post("/api/wallet/card-charge/validate", async (req, res) => {
    try {
        if (!FLW_SECRET_KEY) {
            return res.status(500).json({ success: false, message: "Flutterwave secret key is missing" });
        }

        const otp = String(req.body?.otp || "").trim();
        const flwRef = String(req.body?.flw_ref || "").trim();

        if (!otp || !flwRef) {
            return res.status(400).json({ success: false, message: "OTP and payment reference are required." });
        }

        const response = await axios.post(
            FLW_VALIDATE_URL,
            { otp, flw_ref: flwRef },
            { headers: { Authorization: `Bearer ${FLW_SECRET_KEY}`, "Content-Type": "application/json", Accept: "application/json" } }
        );

        const charge = response.data?.data;

        if (charge?.status === "successful") {
            const verifyResponse = await axios.get(
                `https://api.flutterwave.com/v3/transactions/${charge.id}/verify`,
                { headers: { Authorization: `Bearer ${FLW_SECRET_KEY}` } }
            );
            const transaction = verifyResponse.data?.data;

            if (transaction?.status === "successful") {
                return res.json({
                    success: true,
                    status: "successful",
                    amount: transaction.amount,
                    tx_ref: transaction.tx_ref,
                    transaction_id: transaction.id
                });
            }
        }

        return res.json({
            success: false,
            status: charge?.status || "failed",
            message: charge?.processor_response || "OTP validation failed."
        });
    } catch (error) {
        console.error("OTP validation error:", error.response?.data || error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to validate OTP.",
            error: error.response?.data || error.message
        });
    }
});

// =========================================================
// FLUTTERWAVE CALLBACK
// Verifies the transaction before returning a successful status.
// =========================================================
app.get("/api/flutterwave/callback", async (req, res) => {
    const status = String(req.query.status || "unknown").toLowerCase();
    const txRef = String(req.query.tx_ref || "");

    let verifiedStatus = "failed";
    let verifiedAmount = "";

    try {
        const transactionId = req.query.transaction_id;

        if (transactionId && FLW_SECRET_KEY) {
            const verifyResponse = await axios.get(
                `https://api.flutterwave.com/v3/transactions/${transactionId}/verify`,
                {
                    headers: {
                        Authorization: `Bearer ${FLW_SECRET_KEY}`
                    }
                }
            );

            const transaction = verifyResponse.data?.data;

            if (
                transaction &&
                transaction.status === "successful" &&
                transaction.tx_ref === txRef
            ) {
                verifiedStatus = "successful";
                verifiedAmount = String(transaction.amount || "");
            }
        } else if (status === "successful") {
            // Verification requires the transaction ID; do not credit without it.
            verifiedStatus = "failed";
        }
    } catch (error) {
        console.error("Flutterwave verification error:", error.response?.data || error.message);
        verifiedStatus = "failed";
    }

    const params = new URLSearchParams({
        wallet_status: verifiedStatus,
        tx_ref: txRef
    });

    if (verifiedAmount) {
        params.set("amount", verifiedAmount);
    }

    res.redirect(`/index.html?${params.toString()}`);
});

// ==========================================
// START SERVER
// ==========================================

app.listen(PORT, () => {

    console.log(
        `SUWA DATA backend running on http://localhost:${PORT}`
    );

});

// ==========================================
// BUY AIRTIME
// ==========================================

app.post("/api/airtime/purchase", async (req, res) => {

    try {

        const {
            phone,
            amount,
            network
        } = req.body;

        // Validate phone
        if (!phone) {
            return res.status(400).json({
                success: false,
                message: "Phone number is required"
            });
        }

        // Validate amount
        const airtimeAmount = Number(amount);

        if (
            !Number.isFinite(airtimeAmount) ||
            airtimeAmount <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid airtime amount"
            });
        }

        // Convert Nigerian number to international format
        let customerPhone = phone.trim();

        if (customerPhone.startsWith("0")) {
            customerPhone = "+234" + customerPhone.substring(1);
        }

        if (!customerPhone.startsWith("+234")) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid Nigerian phone number"
            });
        }

        // Generate unique transaction reference
        const reference =
            "SUWA-AIRTIME-" +
            Date.now() +
            "-" +
            Math.floor(Math.random() * 100000);

        /*
         * Flutterwave currently documents Nigerian
         * airtime under bill payments.
         *
         * BIL099 / AT099 is the documented airtime
         * biller/item combination.
         */

        const billerCode = "BIL099";
        const itemCode = "AT099";

        const token = await getFlutterwaveToken();

        const response = await axios.post(
            `https://api.flutterwave.com/v3/billers/${billerCode}/items/${itemCode}/payment`,
            {
                country: "NG",
                customer_id: customerPhone,
                amount: airtimeAmount,
                reference: reference
            },
            {
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    Accept: "application/json"
                }
            }
        );

        console.log(
            "Airtime response:",
            response.data
        );

        return res.json({
            success: true,
            message: "Airtime purchase request successful",
            reference: reference,
            network: network || "AIRTIME",
            phone: customerPhone,
            amount: airtimeAmount,
            flutterwave: response.data
        });

    } catch (error) {

        console.error(
            "Airtime purchase error:",
            error.response?.data ||
            error.message
        );

        return res.status(500).json({

            success: false,

            message:
                "Airtime purchase failed",

            error:
                error.response?.data ||
                error.message

        });

    }

});

// ==========================================
// DIRECT CARD CHARGE
// ==========================================

app.post("/api/charge/initialize", async (req, res) => {
    try {
        const {
            cardNumber,
            cardExpiry,
            cardCvc,
            amount,
            email,
            redirectUrl
        } = req.body;

        // Validate card details and amount
        if (
            !cardNumber ||
            !cardExpiry ||
            !cardCvc ||
            !amount ||
            Number(amount) <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Card details and amount are required"
            });
        }

        const [expiryMonth, expiryYear] = cardExpiry.split("/").map((val) => val.trim());

        if (!expiryMonth || !expiryYear) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid card expiry date"
            });
        }

        const normalizedAmount = Number(amount);
        const txRef = `SUWA-CHARGE-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
        const paymentUrl = redirectUrl || "http://localhost:5000/api/flutterwave/callback";

        // Step 1: Create a charge request
        const chargeResponse = await axios.post(
            FLW_CHARGE_URL,
            {
                tx_ref: txRef,
                amount: normalizedAmount,
                currency: "NGN",
                payment_type: "card",
                redirect_url: paymentUrl,
                order_id: txRef,
                email: email,
                card: {
                    number: cardNumber,
                    expiry_month: expiryMonth,
                    expiry_year: expiryYear,
                    cvv: cardCvc
                }
            },
            {
                headers: {
                    Authorization: `Bearer ${FLW_SECRET_KEY}`,
                    "Content-Type": "application/json",
                    Accept: "application/json"
                }
            }
        );

        return res.json({
            success: true,
            message: "Charge request successful",
            data: chargeResponse.data.data,
            tx_ref: txRef
        });

    } catch (error) {
        console.error("Card charge initialization error:", error.response?.data || error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to initialize card charge",
            error: error.response?.data || error.message
        });
    }
});

// ==========================================
// VALIDATE CHARGE
// ==========================================

app.post("/api/charge/validate", async (req, res) => {
    try {
        const { transactionId, otp } = req.body;

        if (!transactionId || !otp) {
            return res.status(400).json({
                success: false,
                message: "Transaction ID and OTP are required"
            });
        }

        // Step 2: Validate the charge with OTP
        const validateResponse = await axios.post(
            FLW_VALIDATE_URL,
            {
                transaction_id: transactionId,
                otp: otp
            },
            {
                headers: {
                    Authorization: `Bearer ${FLW_SECRET_KEY}`,
                    "Content-Type": "application/json",
                    Accept: "application/json"
                }
            }
        );

        return res.json({
            success: true,
            message: "Charge validation successful",
            data: validateResponse.data.data
        });

    } catch (error) {
        console.error("Charge validation error:", error.response?.data || error.message);
        return res.status(500).json({
            success: false,
            message: "Charge validation failed",
            error: error.response?.data || error.message
        });
    }
});

// =========================================================
// MELE DATA LIVE PRICES AND PURCHASE
// =========================================================
const MELE_DATA_BASE_URL = "https://api.meledata.ng/api/v1/developer";
const MELE_DATA_API_KEY = process.env.MELEDATA_API_KEY;

const MELE_DATA_FALLBACK_PLANS = [
    { plan_id: 553, network: "MTN", plan_name: "110MB (GIFTING)", data_size: "100MB", validity: "1 Day", price: 110 },
    { plan_id: 546, network: "MTN", plan_name: "500MB (SME)", data_size: "500MB", validity: "7 Days", price: 299 },
    { plan_id: 530, network: "MTN", plan_name: "1GB (SME)", data_size: "1GB", validity: "7 Days", price: 399 },
    { plan_id: 605, network: "MTN", plan_name: "2GB", data_size: "2GB", validity: "30 Days", price: 900 },
    { plan_id: 539, network: "MTN", plan_name: "3GB (SME)", data_size: "3GB", validity: "7 Days", price: 1200 },
    { plan_id: 529, network: "MTN", plan_name: "5GB (SME)", data_size: "5GB", validity: "30 Days", price: 1599 },
    { plan_id: 591, network: "MTN", plan_name: "10GB", data_size: "10GB", validity: "30 Days", price: 3398 },
    { plan_id: 625, network: "AIRTEL", plan_name: "200MB", data_size: "200MB", validity: "2 Days", price: 150 },
    { plan_id: 638, network: "AIRTEL", plan_name: "500MB", data_size: "500MB", validity: "7 Days", price: 350 },
    { plan_id: 592, network: "AIRTEL", plan_name: "1GB", data_size: "1GB", validity: "30 Days", price: 350 },
    { plan_id: 640, network: "AIRTEL", plan_name: "2GB", data_size: "2GB", validity: "30 Days", price: 1300 },
    { plan_id: 642, network: "AIRTEL", plan_name: "5GB", data_size: "5GB", validity: "30 Days", price: 2650 },
    { plan_id: 643, network: "AIRTEL", plan_name: "10GB", data_size: "10GB", validity: "30 Days", price: 4400 },
    { plan_id: 596, network: "GLO", plan_name: "500MB", data_size: "500MB", validity: "30 Days", price: 250 },
    { plan_id: 597, network: "GLO", plan_name: "1GB", data_size: "1GB", validity: "30 Days", price: 399 },
    { plan_id: 598, network: "GLO", plan_name: "2GB", data_size: "2GB", validity: "30 Days", price: 820 },
    { plan_id: 599, network: "GLO", plan_name: "3GB", data_size: "3GB", validity: "30 Days", price: 1200 },
    { plan_id: 600, network: "GLO", plan_name: "5GB", data_size: "5GB", validity: "30 Days", price: 1980 },
    { plan_id: 601, network: "GLO", plan_name: "10GB", data_size: "10GB", validity: "30 Days", price: 4200 },
    { plan_id: 629, network: "9MOBILE", plan_name: "500MB", data_size: "500MB", validity: "30 Days", price: 250 },
    { plan_id: 630, network: "9MOBILE", plan_name: "1GB", data_size: "1GB", validity: "30 Days", price: 490 },
    { plan_id: 631, network: "9MOBILE", plan_name: "1.5GB", data_size: "1.5GB", validity: "30 Days", price: 740 },
    { plan_id: 632, network: "9MOBILE", plan_name: "2GB", data_size: "2GB", validity: "30 Days", price: 980 },
    { plan_id: 633, network: "9MOBILE", plan_name: "3GB", data_size: "3GB", validity: "30 Days", price: 1480 },
    { plan_id: 634, network: "9MOBILE", plan_name: "4GB", data_size: "4GB", validity: "30 Days", price: 1980 },
    { plan_id: 635, network: "9MOBILE", plan_name: "5GB", data_size: "5GB", validity: "30 Days", price: 2480 },
    { plan_id: 636, network: "9MOBILE", plan_name: "10GB", data_size: "10GB", validity: "30 Days", price: 4850 }
];

async function getMeleDataPlans() {
    try {
        const response = await axios.get(`${MELE_DATA_BASE_URL}/data/plans`, {
            headers: {
                Authorization: `Token ${MELE_DATA_API_KEY}`,
                "X-API-Key": MELE_DATA_API_KEY,
                Accept: "application/json"
            },
            timeout: 8000
        });

        const plans = response.data?.data?.plans || response.data?.plans || [];
        return plans.length ? plans : MELE_DATA_FALLBACK_PLANS;
    } catch (error) {
        console.error("Error fetching MELE DATA plans:", error.response?.data || error.message);
        return MELE_DATA_FALLBACK_PLANS;
    }
}

app.get("/api/data/plans", async (req, res) => {
    try {
        if (!MELE_DATA_API_KEY) {
            return res.json({ success: true, plans: MELE_DATA_FALLBACK_PLANS, fallback: true });
        }

        const plans = await getMeleDataPlans();
        return res.json({ success: true, plans, fallback: plans === MELE_DATA_FALLBACK_PLANS });
    } catch (error) {
        console.error("MELE DATA plans error:", error.response?.data || error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load live data prices.",
            error: error.response?.data || error.message
        });
    }
});

app.post("/api/data/purchase", async (req, res) => {
    try {
        if (!MELE_DATA_API_KEY) {
            return res.status(500).json({ success: false, message: "MELE DATA API key is missing." });
        }

        const phone = String(req.body?.phone || "").replace(/\D/g, "");
        const network = String(req.body?.network || "").trim().toUpperCase();
        const plan = Number(req.body?.plan);

        if (!/^0[7-9][0-1]\d{8}$/.test(phone)) {
            return res.status(400).json({ success: false, message: "Enter a valid 11-digit Nigerian phone number." });
        }
        if (!["MTN", "AIRTEL", "GLO", "9MOBILE"].includes(network) || !Number.isInteger(plan)) {
            return res.status(400).json({ success: false, message: "Select a valid network and data plan." });
        }

        const livePlans = await getMeleDataPlans();
        const selectedPlan = livePlans.find((item) =>
            Number(item.plan_id || item.plan || item.id) === plan &&
            String(item.network || "").trim().toUpperCase() === network
        );

        if (!selectedPlan) {
            return res.status(400).json({
                success: false,
                message: "The selected data plan is unavailable. Refresh and choose another plan."
            });
        }

        const providerPrice = Number(selectedPlan.price);
        const customerPrice = providerPrice + 60;

        const reference = `SUWA-DATA-${Date.now()}-${Math.floor(Math.random() * 100000)}`;

        const response = await axios.post(
            `${MELE_DATA_BASE_URL}/data`,
            {
                network,
                phone,
                plan,
                "request-id": reference
            },
            {
                headers: {
                    Authorization: `Token ${MELE_DATA_API_KEY}`,
                    "X-API-Key": MELE_DATA_API_KEY,
                    "Content-Type": "application/json",
                    Accept: "application/json"
                },
                timeout: 15000
            }
        );

        return res.json({
            success: true,
            message: "Data purchase dispatched successfully.",
            reference,
            providerPrice,
            customerPrice,
            data: response.data
        });
    } catch (error) {
        console.error("MELE DATA purchase error:", error.response?.data || error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to purchase data bundle.",
            error: error.response?.data || error.message
        });
    }
});

// Fallback route for MELE DATA plans
app.get("/api/data/plans/fallback", (req, res) => {
    res.json({
        success: true,
        plans: MELE_DATA_FALLBACK_PLANS
    });
});

// Fallback route for MELE DATA purchase
app.post("/api/data/purchase/fallback", (req, res) => {
    const { phone, plan } = req.body;

    const fallbackPlan = MELE_DATA_FALLBACK_PLANS.find(
        (p) => Number(p.plan_id) === Number(plan)
    );

    if (!fallbackPlan) {
        return res.status(400).json({
            success: false,
            message: "Invalid plan selected."
        });
    }

    // Simulate successful purchase response
    res.json({
        success: true,
        message: "Data purchase dispatched successfully (fallback).",
        reference: `FALLBACK-${Date.now()}`,
        providerPrice: fallbackPlan.price,
        customerPrice: fallbackPlan.price + 60,
        data: {
            plan_id: fallbackPlan.plan_id,
            network: fallbackPlan.network,
            amount: fallbackPlan.price
        }
    });
});
