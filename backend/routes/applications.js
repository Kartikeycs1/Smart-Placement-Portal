const router = require('express').Router();
const pool = require('../config/db');
const { auth, role, verified, wrap } = require('../middleware/auth');
const { notify } = require('../utils/notify');
const { isEligible } = require('../utils/eligibility');
const { isId } = require('../utils/validate');

router.param('id', (req, res, next, v) => (isId(v) ? next() : res.status(400).json({ error: 'Invalid id' })));
router.param('driveId', (req, res, next, v) => (isId(v) ? next() : res.status(400).json({ error: 'Invalid id' })));

router.post('/drives/:driveId/apply', auth, role('student'), verified, wrap(async (req, res) => {
  const d = (await pool.query(`SELECT d.*, e.branches, e.min_cgpa, e.max_backlogs FROM drives d
    JOIN eligibility_criteria e ON e.drive_id=d.id WHERE d.id=$1`, [req.params.driveId])).rows[0];
  if (!d || d.status !== 'approved') return res.status(404).json({ error: 'Drive not available' });
  if (new Date(d.deadline) < new Date()) return res.status(400).json({ error: 'Deadline passed' });
  const s = (await pool.query('SELECT * FROM students WHERE user_id=$1', [req.user.id])).rows[0];
  if (!isEligible(s, d)) return res.status(403).json({ error: 'You do not meet the eligibility criteria' });
  try {
    await pool.query('INSERT INTO applications (drive_id, student_id) VALUES ($1,$2)', [d.id, req.user.id]);
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Already applied' });
    throw e;
  }
  await notify(d.company_id, `${s.full_name} applied to "${d.title}"`, 'application');
  res.status(201).json({ message: 'Applied' });
}));

router.get('/mine', auth, role('student'), wrap(async (req, res) => {
  const { rows } = await pool.query(`
    SELECT a.id, a.status, a.applied_at, d.title, c.name AS company,
      COALESCE((SELECT json_agg(json_build_object('round',r.name,'seq',r.seq,'result',rr.result,'remarks',rr.remarks) ORDER BY r.seq)
        FROM round_results rr JOIN rounds r ON r.id=rr.round_id WHERE rr.application_id=a.id),'[]') AS results
    FROM applications a JOIN drives d ON d.id=a.drive_id JOIN companies c ON c.user_id=d.company_id
    WHERE a.student_id=$1 ORDER BY a.applied_at DESC`, [req.user.id]);
  res.json(rows);
}));

async function ownApplication(req, res, next) {
  try {
    const { rows } = await pool.query(`SELECT a.*, d.title, d.company_id FROM applications a
      JOIN drives d ON d.id=a.drive_id WHERE a.id=$1 AND d.company_id=$2`, [req.params.id, req.user.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Application not found' });
    req.appRow = rows[0];
    next();
  } catch (e) { next(e); }
}

// Allowed status transitions
const NEXT = { applied: ['shortlisted', 'rejected'], shortlisted: ['selected', 'rejected'], selected: [], rejected: [] };

router.patch('/:id/status', auth, role('company'), ownApplication, wrap(async (req, res) => {
  const { status } = req.body;
  if (!(NEXT[req.appRow.status] || []).includes(status)) return res.status(400).json({ error: `Cannot move from ${req.appRow.status} to ${status}` });
  if (status === 'selected') {
    // If the drive has rounds, the student must have passed every one of them
    const { rows } = await pool.query(`SELECT count(*)::int AS total,
        count(*) FILTER (WHERE EXISTS(SELECT 1 FROM round_results rr WHERE rr.round_id=r.id AND rr.application_id=$2 AND rr.result='pass'))::int AS passed
      FROM rounds r WHERE r.drive_id=$1`, [req.appRow.drive_id, req.params.id]);
    if (rows[0].passed < rows[0].total) return res.status(400).json({ error: 'Student has not passed all rounds yet' });
  }
  await pool.query('UPDATE applications SET status=$1 WHERE id=$2', [status, req.params.id]);
  await notify(req.appRow.student_id, `Your application for "${req.appRow.title}" is now: ${status}`, 'result');
  res.json({ message: 'Updated' });
}));

router.post('/:id/results', auth, role('company'), ownApplication, wrap(async (req, res) => {
  const { round_id, result, remarks } = req.body;
  if (['rejected', 'selected'].includes(req.appRow.status)) return res.status(400).json({ error: `Application is already ${req.appRow.status}` });
  if (!isId(round_id)) return res.status(400).json({ error: 'Valid round_id required' });
  if (!['pass', 'fail'].includes(result)) return res.status(400).json({ error: 'Result must be pass or fail' });
  const r = (await pool.query('SELECT * FROM rounds WHERE id=$1 AND drive_id=$2', [round_id, req.appRow.drive_id])).rows[0];
  if (!r) return res.status(400).json({ error: 'Round does not belong to this drive' });
  await pool.query(`INSERT INTO round_results (application_id, round_id, result, remarks) VALUES ($1,$2,$3,$4)
    ON CONFLICT (application_id, round_id) DO UPDATE SET result=EXCLUDED.result, remarks=EXCLUDED.remarks`,
    [req.params.id, round_id, result, remarks || null]);
  if (result === 'fail') {
    await pool.query("UPDATE applications SET status='rejected' WHERE id=$1", [req.params.id]);
  }
  await notify(req.appRow.student_id, `Round "${r.name}" for "${req.appRow.title}": ${result.toUpperCase()}`, 'result');
  res.json({ message: 'Result saved' });
}));

module.exports = router;
