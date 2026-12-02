const router = require('express').Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { auth, wrap } = require('../middleware/auth');

const BRANCHES = ['CSE', 'IT', 'ECE', 'EE', 'ME', 'CE'];

router.post('/register', wrap(async (req, res) => {
  const { email, password, role } = req.body;
  if (!/^\S+@\S+\.\S+$/.test(email || '')) return res.status(400).json({ error: 'Valid email required' });
  if (!password || password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
  if (!['student', 'company'].includes(role)) return res.status(400).json({ error: 'Role must be student or company' });

  let s = {};
  if (role === 'student') {
    const { full_name, roll_no, branch, cgpa, backlogs } = req.body;
    if (!full_name || !roll_no || !BRANCHES.includes(branch)) return res.status(400).json({ error: 'Name, roll number and valid branch required' });
    if (!(cgpa >= 0 && cgpa <= 10) || !(backlogs >= 0)) return res.status(400).json({ error: 'CGPA must be 0-10 and backlogs >= 0' });
    s = { full_name, roll_no, branch, cgpa, backlogs };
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
  const { rows } = await pool.query('SELECT * FROM users WHERE email=$1', [(email || '').toLowerCase()]);
  const u = rows[0];
  const portalOk = u && (u.role === 'admin') === adminPortal;
  if (!portalOk || !(await bcrypt.compare(password || '', u.password_hash))) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  const token = jwt.sign({ id: u.id, role: u.role }, process.env.JWT_SECRET, { expiresIn: adminPortal ? '2h' : '8h' });
  res.json({ token, user: { id: u.id, email: u.email, role: u.role, is_verified: u.is_verified } });
});

router.post('/login', loginHandler(false));        // student / company only
router.post('/admin-login', loginHandler(true));   // TPO admin only

router.get('/me', auth, wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT id, email, role, is_verified FROM users WHERE id=$1', [req.user.id]);
  res.json(rows[0]);
}));

module.exports = router;
