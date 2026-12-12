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

let accessToken = null;
let tokenExpiresAt = 0;

const FLW_SECRET_KEY =
  process.env.FLW_SECRET_KEY ||
  process.env.FLW_CLIENT_SECRET;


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
