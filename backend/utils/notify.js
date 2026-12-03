const nodemailer = require('nodemailer');
const pool = require('../config/db');

const transporter = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    })
  : null;

async function sendMail(to, subject, text) {
  if (!transporter) { console.log(`[mail skipped: SMTP not configured] to=${to} subject=${subject}\n${text}`); return false; }
  await transporter.sendMail({ from: process.env.MAIL_FROM, to, subject, text });
  return true;
}

async function notify(userId, message, type = 'info') {
  await pool.query('INSERT INTO notifications (user_id, message, type) VALUES ($1,$2,$3)', [userId, message, type]);
  if (!transporter) return;
  try {
    const { rows } = await pool.query('SELECT email FROM users WHERE id=$1', [userId]);
    if (rows[0]) {
      await transporter.sendMail({ from: process.env.MAIL_FROM, to: rows[0].email, subject: 'Placement Portal: ' + type, text: message });
    }
  } catch (e) {
    console.error('Email failed:', e.message); // never block the main request on email
  }
}
module.exports = { notify, sendMail };
