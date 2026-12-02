const router = require('express').Router();
const pool = require('../config/db');
const { auth, role, verified, wrap } = require('../middleware/auth');
const { notify } = require('../utils/notify');
const { BRANCHES, isNum, isInt, isId } = require('../utils/validate');

// Reject non-numeric :id before it reaches Postgres (would otherwise be a 500)
router.param('id', (req, res, next, v) => (isId(v) ? next() : res.status(400).json({ error: 'Invalid id' })));

const ELIGIBLE_FROM = `
  FROM drives d
  JOIN eligibility_criteria e ON e.drive_id = d.id
  JOIN companies c ON c.user_id = d.company_id
  JOIN students s ON s.user_id = $1
  WHERE d.status='approved' AND d.deadline > now()
    AND s.cgpa >= e.min_cgpa AND s.backlogs <= e.max_backlogs
    AND (cardinality(e.branches)=0 OR s.branch = ANY(e.branches))`;

router.post('/', auth, role('company'), verified, wrap(async (req, res) => {
  const { title, description, package_lpa, location, deadline, branches = [], min_cgpa = 0, max_backlogs = 0 } = req.body;
  if (typeof title !== 'string' || !title.trim() || !deadline || !(new Date(deadline) > new Date())) return res.status(400).json({ error: 'Title and a future deadline required' });
  if (!Array.isArray(branches) || !branches.every((b) => BRANCHES.includes(b))) return res.status(400).json({ error: 'Invalid branches' });
  if (!isNum(min_cgpa, 0, 10) || !isInt(max_backlogs, 0)) return res.status(400).json({ error: 'Min CGPA must be 0-10 and max backlogs a whole number >= 0' });
  if (package_lpa != null && package_lpa !== '' && !isNum(package_lpa, 0, 9999)) return res.status(400).json({ error: 'Invalid package' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const d = await client.query(
      'INSERT INTO drives (company_id,title,description,package_lpa,location,deadline) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',
      [req.user.id, title, description || '', (package_lpa === '' ? null : package_lpa) ?? null, location || '', deadline]);
    await client.query('INSERT INTO eligibility_criteria (drive_id,branches,min_cgpa,max_backlogs) VALUES ($1,$2,$3,$4)',
      [d.rows[0].id, branches, min_cgpa, max_backlogs]);
    await client.query(`INSERT INTO notifications (user_id,message,type)
      SELECT id, $1, 'drive' FROM users WHERE role='admin'`, [`New drive "${title}" awaits approval`]);
    await client.query('COMMIT');
    res.status(201).json({ id: d.rows[0].id });
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
}));

router.get('/mine', auth, role('company'), wrap(async (req, res) => {
  const { rows } = await pool.query(`
    SELECT d.*, e.branches, e.min_cgpa, e.max_backlogs,
      (SELECT count(*) FROM applications a WHERE a.drive_id=d.id)::int AS applicants
    FROM drives d JOIN eligibility_criteria e ON e.drive_id=d.id
    WHERE d.company_id=$1 ORDER BY d.created_at DESC`, [req.user.id]);
  res.json(rows);
}));

router.get('/eligible', auth, role('student'), wrap(async (req, res) => {
  const { rows } = await pool.query(`
    SELECT d.id, d.title, d.description, d.package_lpa, d.location, d.deadline, c.name AS company,
      e.branches, e.min_cgpa, e.max_backlogs,
      EXISTS(SELECT 1 FROM applications a WHERE a.drive_id=d.id AND a.student_id=$1) AS applied
    ${ELIGIBLE_FROM} ORDER BY d.deadline`, [req.user.id]);
  res.json(rows);
}));

router.get('/pending', auth, role('admin'), wrap(async (req, res) => {
  const { rows } = await pool.query(`
    SELECT d.*, c.name AS company, e.branches, e.min_cgpa, e.max_backlogs
    FROM drives d JOIN companies c ON c.user_id=d.company_id JOIN eligibility_criteria e ON e.drive_id=d.id
    WHERE d.status='pending' ORDER BY d.created_at`);
  res.json(rows);
}));

router.patch('/:id/status', auth, role('admin'), wrap(async (req, res) => {
  const { status } = req.body;
  if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
  const { rows } = await pool.query("UPDATE drives SET status=$1 WHERE id=$2 AND status='pending' RETURNING *", [status, req.params.id]);
  if (!rows[0]) return res.status(404).json({ error: 'Pending drive not found' });
  await notify(rows[0].company_id, `Your drive "${rows[0].title}" was ${status}`, 'drive');
  if (status === 'approved') {
    // In-app notification to every currently eligible, verified student
    await pool.query(`
      INSERT INTO notifications (user_id,message,type)
      SELECT s.user_id, $2, 'drive'
      FROM drives d JOIN eligibility_criteria e ON e.drive_id=d.id CROSS JOIN students s
      JOIN users u ON u.id=s.user_id AND u.is_verified
      WHERE d.id=$1 AND s.cgpa>=e.min_cgpa AND s.backlogs<=e.max_backlogs
        AND (cardinality(e.branches)=0 OR s.branch=ANY(e.branches))`,
      [rows[0].id, `New drive open for you: "${rows[0].title}"`]);
  }
  res.json({ message: 'Updated' });
}));

async function ownDrive(req, res, next) {
  try {
    const { rows } = await pool.query('SELECT * FROM drives WHERE id=$1 AND company_id=$2', [req.params.id, req.user.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Drive not found' });
    req.drive = rows[0];
    next();
  } catch (e) { next(e); }
}

router.get('/:id/applicants', auth, role('company'), ownDrive, wrap(async (req, res) => {
  const { rows } = await pool.query(`
    SELECT a.id, a.status, a.applied_at, s.user_id, s.full_name, s.roll_no, s.branch, s.cgpa, s.backlogs, s.skills,
      (s.resume_path IS NOT NULL) AS has_resume,
      COALESCE((SELECT json_agg(json_build_object('round_id',rr.round_id,'result',rr.result,'remarks',rr.remarks))
                FROM round_results rr WHERE rr.application_id=a.id), '[]') AS results
    FROM applications a JOIN students s ON s.user_id=a.student_id
    WHERE a.drive_id=$1 ORDER BY s.cgpa DESC`, [req.params.id]);
  res.json(rows);
}));

router.get('/:id/rounds', auth, role('company'), ownDrive, wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM rounds WHERE drive_id=$1 ORDER BY seq', [req.params.id]);
  res.json(rows);
}));

router.post('/:id/rounds', auth, role('company'), ownDrive, wrap(async (req, res) => {
  const { name, seq } = req.body;
  if (typeof name !== 'string' || !name.trim() || !isInt(seq, 1, 50)) return res.status(400).json({ error: 'Round name and sequence >= 1 required' });
  try {
    const { rows } = await pool.query('INSERT INTO rounds (drive_id,seq,name) VALUES ($1,$2,$3) RETURNING *', [req.params.id, seq, name]);
    res.status(201).json(rows[0]);
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'A round with this sequence already exists' });
    throw e;
  }
}));

module.exports = router;
