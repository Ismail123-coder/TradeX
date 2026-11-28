const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
});

const sendOTP = async (email, otp, purpose = "verification") => {
    const titles = {
        login: "Verify your login",
        verification: "Verify your email address",
        reset: "Reset your password",
    };

    const title = titles[purpose] || titles.verification;

    await transporter.sendMail({
        from: `"TradeX" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: `TradeX - ${title}`,
        text: `Your TradeX OTP is ${otp}. It expires in 5 minutes.`,
        html: `
      <div style="font-family: Arial; max-width: 500px; margin: auto;">
        <h2 style="color: #171a1f;">◆ TradeX</h2>

        <h3>${title}</h3>

        <p>Use the following OTP to continue.</p>

        <h1 style="
          background: #f7f2ec;
          padding: 20px;
          text-align: center;
          letter-spacing: 8px;
          border-radius: 8px;
        ">
          ${otp}
        </h1>

        <p>This code is valid for 5 minutes.</p>
        <p>Do not share this OTP with anyone.</p>

        <hr />

        <small>
          If you did not request this code,
          please ignore this email.
        </small>
      </div>
    `,
    });
};

module.exports = sendOTP;