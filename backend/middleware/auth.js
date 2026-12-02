const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const auth = (req, res, next) => {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Not authenticated' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
};

const role = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'Forbidden' });

// Students/companies must be verified by the TPO before acting
const verified = async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT is_verified FROM users WHERE id=$1', [req.user.id]);
    if (!rows[0]?.is_verified) return res.status(403).json({ error: 'Your account is not yet verified by the TPO' });
    next();
  } catch (e) { next(e); }
};

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = { auth, role, verified, wrap };
