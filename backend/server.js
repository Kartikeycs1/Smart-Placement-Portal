require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

if (!process.env.JWT_SECRET || !process.env.DATABASE_URL) {
  console.error('Missing JWT_SECRET or DATABASE_URL in .env');
  process.exit(1);
}

if (process.env.JWT_SECRET.length < 32 || /change-this/i.test(process.env.JWT_SECRET)) {
  console.error('JWT_SECRET is too short or still the example value. Use a random string of 32+ characters.');
  process.exit(1);
}

const app = express();
app.set('trust proxy', 1); // Render sits behind a proxy (needed for rate limiting)
app.use(helmet());
app.use(cors({ origin: (process.env.CLIENT_ORIGIN || '').split(',').map((o) => o.trim().replace(/\/$/, '')) }));
app.use(express.json({ limit: '100kb' }));
// Strict limit on credential guessing; looser one for registration so a shared campus IP isn't locked out
app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, max: 30 }));
app.use('/api/auth/admin-login', rateLimit({ windowMs: 15 * 60 * 1000, max: 10 }));
app.use('/api/auth/forgot-password', rateLimit({ windowMs: 60 * 60 * 1000, max: 10 }));
app.use('/api/auth/reset-password', rateLimit({ windowMs: 15 * 60 * 1000, max: 20 }));
app.use('/api/auth/register', rateLimit({ windowMs: 60 * 60 * 1000, max: 100 }));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/students', require('./routes/students'));
app.use('/api/companies', require('./routes/companies'));
app.use('/api/drives', require('./routes/drives'));
app.use('/api/applications', require('./routes/applications'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/admin', require('./routes/admin'));
app.get('/api/health', (req, res) => res.json({ ok: true }));

app.use((err, req, res, next) => {
  console.error(err);
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'File is too large (resume max 2 MB, photo/logo max 300 KB)' });
  const known = err.message && /^Only (PDF|JPEG)/.test(err.message);
  res.status(known ? 400 : 500).json({ error: known ? err.message : 'Server error' });
});

const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`API running on http://localhost:${port}`));
