// Sends email through SMTP (nodemailer). If SMTP isn't configured, it logs instead
// ("dry run") so development works with zero setup.
const nodemailer = require("nodemailer");

const isConfigured = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

let transporter;
const getTransporter = () => {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
};

// Resolves { sent: true } or { sent: false, dryRun: true }; throws if SMTP is configured but fails.
const sendMail = async ({ to, subject, text, html }) => {
  if (!isConfigured()) {
    console.log(`[mail:dry-run] to=${to} subject="${subject}"\n${text}\n`);
    return { sent: false, dryRun: true };
  }
  await getTransporter().sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text, html });
  return { sent: true };
};

module.exports = { sendMail, isConfigured };
