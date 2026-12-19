// Admin accounts, by email. Set ADMIN_EMAILS in .env as a comma-separated list
// to change it; until then babyjohn@gmail.com is the admin.
const DEFAULT_ADMINS = "babyjohn@gmail.com";

const adminEmails = () =>
  (process.env.ADMIN_EMAILS || DEFAULT_ADMINS)
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

const isAdminEmail = (email) => !!email && adminEmails().includes(String(email).trim().toLowerCase());

module.exports = { isAdminEmail };
