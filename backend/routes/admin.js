const router = require('express').Router();
const pool = require('../config/db');
const { auth, role, wrap } = require('../middleware/auth');
const { notify } = require('../utils/notify');

router.use(auth, role('admin'));

router.get('/users/pending', wrap(async (req, res) => {
  const { rows } = await pool.query(`
    SELECT u.id, u.email, u.role, COALESCE(s.full_name, c.name) AS name,
      s.roll_no, s.branch, s.cgpa, s.backlogs, c.website
    FROM users u LEFT JOIN students s ON s.user_id=u.id LEFT JOIN companies c ON c.user_id=u.id
    WHERE u.is_verified=false AND u.role<>'admin' ORDER BY u.created_at`);
  res.json(rows);
}));

router.patch('/users/:id/verify', wrap(async (req, res) => {
  const { rowCount } = await pool.query("UPDATE users SET is_verified=true WHERE id=$1 AND role<>'admin'", [req.params.id]);
  if (!rowCount) return res.status(404).json({ error: 'User not found' });
  await notify(req.params.id, 'Your account has been verified by the TPO', 'account');
  res.json({ message: 'Verified' });
}));

router.get('/reports/summary', wrap(async (req, res) => {
  const q = (sql) => pool.query(sql).then((r) => r.rows);
  const [totals] = await q(`SELECT
    (SELECT count(*) FROM students)::int AS students,
    (SELECT count(*) FROM drives WHERE status='approved')::int AS drives,
    (SELECT count(*) FROM applications)::int AS applications,
    (SELECT count(DISTINCT student_id) FROM applications WHERE status='selected')::int AS placed`);
  const branchWise = await q(`SELECT s.branch, count(*)::int AS total,
    count(*) FILTER (WHERE EXISTS(SELECT 1 FROM applications a WHERE a.student_id=s.user_id AND a.status='selected'))::int AS placed
    FROM students s GROUP BY s.branch ORDER BY s.branch`);
  const companyWise = await q(`SELECT c.name AS company, count(*)::int AS selected FROM applications a
    JOIN drives d ON d.id=a.drive_id JOIN companies c ON c.user_id=d.company_id
    WHERE a.status='selected' GROUP BY c.name ORDER BY selected DESC`);
  const [packages] = await q(`SELECT round(avg(d.package_lpa),2) AS avg_lpa, max(d.package_lpa) AS max_lpa, min(d.package_lpa) AS min_lpa
    FROM applications a JOIN drives d ON d.id=a.drive_id WHERE a.status='selected'`);
  res.json({ totals, branchWise, companyWise, packages });
}));

// CSV cell escaping, including protection against spreadsheet formula injection
const esc = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

router.get('/reports/export.csv', wrap(async (req, res) => {
  const { rows } = await pool.query(`SELECT s.full_name, s.roll_no, s.branch, s.cgpa, c.name AS company, d.title, d.package_lpa
    FROM applications a JOIN students s ON s.user_id=a.student_id JOIN drives d ON d.id=a.drive_id
    JOIN companies c ON c.user_id=d.company_id WHERE a.status='selected' ORDER BY s.branch, s.full_name`);
  const head = ['Name', 'Roll No', 'Branch', 'CGPA', 'Company', 'Role', 'Package (LPA)'];
  const csv = [head.join(','), ...rows.map((r) => Object.values(r).map(esc).join(','))].join('\n');
  res.set({ 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="placements.csv"' }).send(csv);
}));

module.exports = router;
