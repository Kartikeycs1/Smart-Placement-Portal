require('dotenv').config();
const bcrypt = require('bcrypt');
const pool = require('../config/db');
(async () => {
  const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
  await pool.query(`INSERT INTO users (email,password_hash,role,is_verified) VALUES ($1,$2,'admin',true)
    ON CONFLICT (email) DO NOTHING`, [process.env.ADMIN_EMAIL.toLowerCase(), hash]);
  console.log('Admin ready:', process.env.ADMIN_EMAIL);
  await pool.end();
})();
