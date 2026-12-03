const router = require('express').Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const pool = require('../config/db');
const { sendMail } = require('../utils/notify');
const { auth, wrap } = require('../middleware/auth');

const { BRANCHES, isNum, isInt } = require('../utils/validate');

// Used to keep login timing the same whether or not the email exists
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

router.post('/register', wrap(async (req, res) => {
  const { email, password, role } = req.body;
  if (!/^\S+@\S+\.\S+$/.test(email || '')) return res.status(400).json({ error: 'Valid email required' });
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) return res.status(400).json({ error: 'Password must be 8-72 characters' });
  if (!['student', 'company'].includes(role)) return res.status(400).json({ error: 'Role must be student or company' });

  let s = {};
  if (role === 'student') {
    const { full_name, roll_no, branch, cgpa, backlogs } = req.body;
    if (typeof full_name !== 'string' || typeof roll_no !== 'string' || !full_name.trim() || !roll_no.trim() || !BRANCHES.includes(branch)) return res.status(400).json({ error: 'Name, roll number and valid branch required' });
    if (!isNum(cgpa, 0, 10) || !isInt(backlogs, 0)) return res.status(400).json({ error: 'CGPA must be 0-10 and backlogs a whole number >= 0' });
    s = { full_name: full_name.trim(), roll_no: roll_no.trim().toUpperCase(), branch, cgpa, backlogs };
  } else if (!req.body.name) return res.status(400).json({ error: 'Company name required' });

  const hash = await bcrypt.hash(password, 12);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const u = await client.query('INSERT INTO users (email, password_hash, role) VALUES ($1,$2,$3) RETURNING id', [email.toLowerCase(), hash, role]);
    const id = u.rows[0].id;
    if (role === 'student') {
      await client.query('INSERT INTO students (user_id, full_name, roll_no, branch, cgpa, backlogs) VALUES ($1,$2,$3,$4,$5,$6)',
        [id, s.full_name, s.roll_no, s.branch, s.cgpa, s.backlogs]);
    } else {
      await client.query('INSERT INTO companies (user_id, name, website, description) VALUES ($1,$2,$3,$4)',
        [id, req.body.name, req.body.website || null, req.body.description || null]);
    }
    await client.query('COMMIT');
    res.status(201).json({ message: 'Registered. Wait for TPO verification before applying/posting.' });
  } catch (e) {
    await client.query('ROLLBACK');
    if (e.code === '23505') return res.status(409).json({ error: 'Email or roll number already registered' });
    throw e;
  } finally {
    client.release();
  }
}));

// Users (student/company) and admin log in through separate endpoints,
// so an account can only sign in through its own portal.
const loginHandler = (adminPortal) => wrap(async (req, res) => {
  const { email, password } = req.body;
  if (typeof email !== 'string' || typeof password !== 'string') return res.status(400).json({ error: 'Email and password required' });
  const { rows } = await pool.query('SELECT * FROM users WHERE email=$1', [email.toLowerCase()]);
  const u = rows[0];
  const portalOk = u && (u.role === 'admin') === adminPortal;
  const match = await bcrypt.compare(password, portalOk ? u.password_hash : DUMMY_HASH);
  if (!portalOk || !match) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  const token = jwt.sign({ id: u.id, role: u.role }, process.env.JWT_SECRET, { expiresIn: adminPortal ? '2h' : '8h' });
  res.json({ token, user: { id: u.id, email: u.email, role: u.role, is_verified: u.is_verified } });
});

router.post('/login', loginHandler(false));        // student / company only
router.post('/admin-login', loginHandler(true));   // TPO admin only

// ---- Password reset: one-time link, valid 30 minutes, token stored only as a hash ----
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
const mask = (e) => e.replace(/^(.).*(@.*)$/, '$1***$2'); // k***@gmail.com, so logs don't hold full addresses

router.post('/forgot-password', wrap(async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  // Same answer whether or not the account exists, so this can't be used to find registered emails
  res.json({ message: 'If that email is registered, a reset link has been sent. It is valid for 30 minutes.' });
  try {
    // The admin portal only resets admin accounts; the user portal only resets students/companies
    const isAdminPortal = req.body.admin === true;
    const u = (await pool.query(`SELECT id, email FROM users WHERE email=$1 AND (role='admin') = $2`, [email, isAdminPortal])).rows[0];
    if (!u) { console.log(`[reset] no ${isAdminPortal ? 'admin' : 'student/company'} account for ${mask(email)}; nothing sent`); return; }
    const token = crypto.randomBytes(32).toString('hex');
    await pool.query('UPDATE password_resets SET used=true WHERE user_id=$1 AND NOT used', [u.id]);
    await pool.query("INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES ($1,$2, now() + interval '30 minutes')", [u.id, sha(token)]);
    const origins = (process.env.CLIENT_ORIGIN || '').split(',').map((o) => o.trim());
    const base = ((isAdminPortal ? (process.env.ADMIN_APP_URL || origins[1]) : (process.env.APP_URL || origins[0])) || '').trim().replace(/\/$/, '');
    const sent = await sendMail(u.email, 'Placement Portal: reset your password',
      `Use this link to set a new password (valid for 30 minutes):\n\n${base}/reset-password?token=${token}\n\nIf you did not ask for this, ignore this email.`);
    if (sent) console.log(`[reset] email handed to the mail service for ${mask(u.email)} (link base ${base || 'EMPTY - set APP_URL'})`);
  } catch (e) { console.error('Password reset email failed:', e.message); }
}));

router.post('/reset-password', wrap(async (req, res) => {
  const { token, password } = req.body;
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return res.status(400).json({ error: 'Invalid or expired reset link' });
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) return res.status(400).json({ error: 'Password must be 8-72 characters' });
  const hash = await bcrypt.hash(password, 12);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const r = await client.query('UPDATE password_resets SET used=true WHERE token_hash=$1 AND NOT used AND expires_at > now() RETURNING user_id', [sha(token)]);
    if (!r.rows[0]) { await client.query('ROLLBACK'); return res.status(400).json({ error: 'Invalid or expired reset link' }); }
    await client.query('UPDATE users SET password_hash=$1 WHERE id=$2', [hash, r.rows[0].user_id]);
    await client.query('COMMIT');
    res.json({ message: 'Password updated. You can sign in now.' });
  } catch (e) { await client.query('ROLLBACK').catch(() => {}); throw e; } finally { client.release(); }
}));

router.get('/me', auth, wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT id, email, role, is_verified FROM users WHERE id=$1', [req.user.id]);
  res.json(rows[0]);
}));

module.exports = router;
