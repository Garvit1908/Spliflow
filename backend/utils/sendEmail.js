const nodemailer = require("nodemailer");

let cachedTransport = null;

function isSmtpConfigured() {
    return Boolean(
        process.env.SMTP_HOST &&
        process.env.SMTP_USER &&
        process.env.SMTP_PASS
    );
}

function getTransport() {
    if (!cachedTransport) {
        cachedTransport = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port: Number(process.env.SMTP_PORT) || 587,
            secure: Number(process.env.SMTP_PORT) === 465,
            auth: {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS
            }
        });
    }
    return cachedTransport;
}

async function sendEmail({ to, subject, text, html }) {
    const from = process.env.EMAIL_FROM || "SplitFlow <no-reply@splitflow.local>";

    if (!isSmtpConfigured()) {
        if (process.env.NODE_ENV === "production") {
            throw new Error("SMTP email delivery is not configured");
        }
        console.log(`\n[DEV EMAIL] To: ${to} | Subject: ${subject}\n${text}\n`);
        return { accepted: [to], devMode: true };
    }

    const transporter = getTransport();
    return transporter.sendMail({ from, to, subject, text, html });
}

module.exports = sendEmail;
module.exports.isSmtpConfigured = isSmtpConfigured;
