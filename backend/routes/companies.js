const router = require('express').Router();
const multer = require('multer');
const pool = require('../config/db');
const { auth, role, wrap } = require('../middleware/auth');

// The browser sends a small cropped JPEG; we verify it really is one
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 300 * 1024 },
  fileFilter: (req, file, cb) => cb(file.mimetype === 'image/jpeg' ? null : new Error('Only JPEG logos allowed'), file.mimetype === 'image/jpeg'),
});

router.get('/profile', auth, role('company'), wrap(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT c.user_id, c.name, c.website, c.description, (c.logo IS NOT NULL) AS has_logo, u.email, u.is_verified
     FROM companies c JOIN users u ON u.id=c.user_id WHERE c.user_id=$1`, [req.user.id]);
  res.json(rows[0]);
}));

router.post('/logo', auth, role('company'), upload.single('logo'), wrap(async (req, res) => {
  const b = req.file?.buffer;
  if (!b || b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return res.status(400).json({ error: 'Only JPEG logos allowed' });
  await pool.query('UPDATE companies SET logo=$1 WHERE user_id=$2', [b, req.user.id]);
  res.json({ message: 'Company logo updated' });
}));

router.delete('/logo', auth, role('company'), wrap(async (req, res) => {
  await pool.query('UPDATE companies SET logo=NULL WHERE user_id=$1', [req.user.id]);
  res.json({ message: 'Company logo removed' });
}));

router.get('/logo', auth, role('company'), wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT logo FROM companies WHERE user_id=$1', [req.user.id]);
  if (!rows[0]?.logo) return res.status(404).json({ error: 'No logo' });
  res.set({ 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-cache' }).send(rows[0].logo);
}));

module.exports = router;
