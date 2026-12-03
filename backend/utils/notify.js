const nodemailer = require('nodemailer');
const pool = require('../config/db');

const transporter = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    })
  : null;

// Email goes out one of two ways:
//  1) BREVO_API_KEY set  -> HTTPS API (works on hosts that block SMTP ports, e.g. Render's free plan)
//  2) SMTP_HOST set      -> SMTP via nodemailer
// With neither, the message is only printed in the server log.
const emailEnabled = () => !!(process.env.BREVO_API_KEY || transporter);

async function sendMail(to, subject, text) {
  if (process.env.BREVO_API_KEY) {
    const res = await fetch(process.env.BREVO_API_URL || 'https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { email: process.env.MAIL_FROM, name: 'Placement Portal' }, to: [{ email: to }], subject, textContent: text }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`Brevo API ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return true;
  }
  if (!transporter) { console.log(`[mail skipped: email not configured] to=${to} subject=${subject}\n${text}`); return false; }
  await transporter.sendMail({ from: process.env.MAIL_FROM, to, subject, text });
  return true;
}

async function notify(userId, message, type = 'info') {
  await pool.query('INSERT INTO notifications (user_id, message, type) VALUES ($1,$2,$3)', [userId, message, type]);
  if (!emailEnabled()) return;
  try {
    const { rows } = await pool.query('SELECT email FROM users WHERE id=$1', [userId]);
    if (rows[0]) await sendMail(rows[0].email, 'Placement Portal: ' + type, message);
  } catch (e) {
    console.error('Email failed:', e.message); // never block the main request on email
  }
}
module.exports = { notify, sendMail };
