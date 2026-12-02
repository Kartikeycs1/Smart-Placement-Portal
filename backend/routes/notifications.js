const router = require('express').Router();
const pool = require('../config/db');
const { auth, wrap } = require('../middleware/auth');

router.use(auth);
router.get('/', wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50', [req.user.id]);
  res.json(rows);
}));
router.patch('/read-all', wrap(async (req, res) => {
  await pool.query('UPDATE notifications SET is_read=true WHERE user_id=$1', [req.user.id]);
  res.json({ message: 'ok' });
}));
module.exports = router;
