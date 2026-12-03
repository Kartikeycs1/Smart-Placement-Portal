const router = require('express').Router();
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const pool = require('../config/db');
const fs = require('fs');
const { auth, role, wrap } = require('../middleware/auth');
const { BRANCHES, isNum, isInt, isId } = require('../utils/validate');

const upload = multer({
  storage: multer.diskStorage({
    destination: path.join(__dirname, '..', 'uploads'),
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + '.pdf'),
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = file.mimetype === 'application/pdf';
    cb(ok ? null : new Error('Only PDF resumes allowed'), ok);
  },
});

router.get('/profile', auth, role('student'), wrap(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT s.user_id, s.full_name, s.roll_no, s.branch, s.cgpa, s.backlogs, s.skills, s.resume_path,
            (s.avatar IS NOT NULL) AS has_avatar, u.email, u.is_verified
     FROM students s JOIN users u ON u.id=s.user_id WHERE s.user_id=$1`, [req.user.id]);
  res.json(rows[0]);
}));

router.put('/profile', auth, role('student'), wrap(async (req, res) => {
  const { full_name, branch, cgpa, backlogs, skills } = req.body;
  if (typeof full_name !== 'string' || !full_name.trim() || !BRANCHES.includes(branch) || !isNum(cgpa, 0, 10) || !isInt(backlogs, 0))
    return res.status(400).json({ error: 'Invalid name, branch, CGPA or backlogs' });
  const cur = (await pool.query('SELECT branch, cgpa, backlogs FROM students WHERE user_id=$1', [req.user.id])).rows[0];
  await pool.query('UPDATE students SET full_name=$1, branch=$2, cgpa=$3, backlogs=$4, skills=$5 WHERE user_id=$6',
    [full_name, branch, cgpa, backlogs, skills || '', req.user.id]);
  // Academic data changed -> TPO must re-verify (prevents inflating eligibility)
  const changed = cur.branch !== branch || Number(cur.cgpa) !== Number(cgpa) || Number(cur.backlogs) !== Number(backlogs);
  if (changed) await pool.query('UPDATE users SET is_verified=false WHERE id=$1', [req.user.id]);
  res.json({ message: changed ? 'Saved. Academic details changed, so the TPO must verify again.' : 'Profile saved.' });
}));

// ---- Profile photo: the browser sends a small cropped JPEG; we verify it really is one ----
const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 300 * 1024 },
  fileFilter: (req, file, cb) => cb(file.mimetype === 'image/jpeg' ? null : new Error('Only JPEG photos allowed'), file.mimetype === 'image/jpeg'),
});

router.post('/avatar', auth, role('student'), avatarUpload.single('avatar'), wrap(async (req, res) => {
  const b = req.file?.buffer;
  if (!b || b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return res.status(400).json({ error: 'Only JPEG photos allowed' });
  await pool.query('UPDATE students SET avatar=$1 WHERE user_id=$2', [b, req.user.id]);
  res.json({ message: 'Profile photo updated' });
}));

router.delete('/avatar', auth, role('student'), wrap(async (req, res) => {
  await pool.query('UPDATE students SET avatar=NULL WHERE user_id=$1', [req.user.id]);
  res.json({ message: 'Profile photo removed' });
}));

router.get('/avatar', auth, role('student'), wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT avatar FROM students WHERE user_id=$1', [req.user.id]);
  if (!rows[0]?.avatar) return res.status(404).json({ error: 'No photo' });
  res.set({ 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-cache' }).send(rows[0].avatar);
}));

router.post('/resume', auth, role('student'), upload.single('resume'), wrap(async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'PDF file required' });
  const old = (await pool.query('SELECT resume_path FROM students WHERE user_id=$1', [req.user.id])).rows[0]?.resume_path;
  await pool.query('UPDATE students SET resume_path=$1 WHERE user_id=$2', [req.file.filename, req.user.id]);
  if (old) fs.unlink(path.join(__dirname, '..', 'uploads', old), () => {}); // don't leave orphaned files
  res.json({ message: 'Resume uploaded' });
}));

// Allowed: the student themself, the TPO, or a company that has an application from this student
router.get('/:userId/resume', auth, wrap(async (req, res) => {
  if (!isId(req.params.userId)) return res.status(400).json({ error: 'Invalid id' });
  const id = Number(req.params.userId);
  if (req.user.role === 'student' && req.user.id !== id) return res.status(403).json({ error: 'Forbidden' });
  if (req.user.role === 'company') {
    const { rowCount } = await pool.query(
      'SELECT 1 FROM applications a JOIN drives d ON d.id=a.drive_id WHERE a.student_id=$1 AND d.company_id=$2 LIMIT 1', [id, req.user.id]);
    if (!rowCount) return res.status(403).json({ error: 'Forbidden' });
  }
  const { rows } = await pool.query('SELECT resume_path FROM students WHERE user_id=$1', [id]);
  if (!rows[0]?.resume_path) return res.status(404).json({ error: 'No resume' });
  res.sendFile(path.join(__dirname, '..', 'uploads', rows[0].resume_path));
}));

module.exports = router;
