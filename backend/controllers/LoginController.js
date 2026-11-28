const User = require("../models/UserModel");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const sendOTP = require("../services/emailService");
const { generateOTP, hashOTP } = require("../utils/otp");

const respond = (res, status, success, message, extra = {}) =>
    res.status(status).json({
        success,
        message,
        ...extra,
    });

const sessionAction = (req, action) =>
    new Promise((resolve, reject) => {
        req.session[action]((error) =>
            error ? reject(error) : resolve()
        );
    });

const publicUser = (user) => ({
    id: user._id,
    username: user.username,
    email: user.email,
    isEmailVerified: user.isEmailVerified,
    virtualBalance: user.virtualBalancePaise / 100,
});

// Login with Email and Password

const Login = async (req, res) => {
    try {
        let { email, password } = req.body || {};

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password ||
            email.length > 254 ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return respond(res, 400, false, "Invalid login details");
        }

        email = email.trim().toLowerCase();

        const user = await User.findOne({ email }).select("+password");

        if (!user || !(await bcrypt.compare(password, user.password))) {
            return respond(res, 401, false, "Invalid email or password");
        }

        if (!user.isEmailVerified) {
            return respond(res, 403, false, "Please verify your email first");
        }

        const challengeId = crypto.randomBytes(32).toString("hex");

        const { otp, ...otpData } = generateOTP(challengeId);

        const updatedUser = await User.findOneAndUpdate(
            {
                _id: user._id,
                isEmailVerified: true,
                password: user.password,
                $or: [
                    { otpSentAt: null },
                    {
                        otpSentAt: {
                            $lte: new Date(Date.now() - 60000),
                        },
                    },
                ],
            },
            {
                $set: {
                    otpChallenge: challengeId,
                    ...otpData,
                },
            },
            {  returnDocument: "after"}
        );

        if (!updatedUser) {
            return respond(
                res,
                429,
                false,
                "Unable to start login. Please try again after 60 seconds."
            );
        }

        await sessionAction(req, "regenerate");

        req.session.pendingLogin = {
            userId: user._id.toString(),
            challengeId,
        };

        req.session.cookie.maxAge = 10 * 60 * 1000;

        await sessionAction(req, "save");

        try {
            await sendOTP(email, otp, "login");
        } catch (error) {
            console.error("Login OTP delivery failed:", error.code || error.name);

            return respond(
                res,
                503,
                false,
                "Unable to send OTP. Try logging in again after 60 seconds."
            );
        }

        return respond(res, 200, true, "Login OTP sent", {
            verificationRequired: true,
        });

    } catch (error) {
        console.error("Login error:", error.name);

        return respond(res, 500, false, "Internal server error");
    }
};

// Verify Login OTP

const VerifyLoginOTP = async (req, res) => {
    try {
        const { otp } = req.body || {};
        const pendingLogin = req.session.pendingLogin;

        if (!pendingLogin) {
            return respond(res, 401, false, "Please log in first");
        }

        if (typeof otp !== "string" || !/^\d{6}$/.test(otp)) {
            return respond(res, 400, false, "Enter a valid six-digit OTP");
        }

        const { userId, challengeId } = pendingLogin;

        const filter = {
            _id: userId,
            isEmailVerified: true,
            otpChallenge: challengeId,
            otpExpiresAt: { $gt: new Date() },
            otpAttempts: { $gt: 0 },
        };

        const user = await User.findOneAndUpdate(
            {
                ...filter,
                otpHash: hashOTP(challengeId, otp),
            },
            {
                $unset: {
                    otpChallenge: "",
                    otpHash: "",
                    otpExpiresAt: "",
                    otpSentAt: "",
                    otpAttempts: "",
                },
            },
            { returnDocument: "after" }
        );

        if (!user) {
            await User.updateOne(filter, {
                $inc: { otpAttempts: -1 },
            });

            return respond(
                res,
                400,
                false,
                "Invalid or expired OTP, or attempts exhausted"
            );
        }

        await sessionAction(req, "regenerate");

        req.session.userId = user._id.toString();
        req.session.sessionVersion = user.sessionVersion;

        req.session.cookie.maxAge = 8 * 60 * 60 * 1000;

        await sessionAction(req, "save");

        return respond(res, 200, true, "Login successful", {
            user: publicUser(user),
        });

    } catch (error) {
        console.error("Login verification error:", error.name);

        return respond(res, 500, false, "Internal server error");
    }
};

// Get Authenticated User

const GetCurrentUser = (req, res) => {
    return respond(res, 200, true, "User authenticated", {
        user: publicUser(req.user),
    });
};

// Logout

const Logout = (req, res) => {
    req.session.destroy((error) => {
        if (error) {
            console.error("Logout error:", error.name);

            return respond(res, 500, false, "Unable to log out");
        }

        res.clearCookie("tradex.sid", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/",
        });

        return respond(res, 200, true, "Logout successful");
    });
};

module.exports = {
    Login,
    VerifyLoginOTP,
    GetCurrentUser,
    Logout,
};