-- Run: psql "$DATABASE_URL" -f database/schema.sql
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('student','company','admin')),
  is_verified   BOOLEAN NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS students (
  user_id     INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  full_name   TEXT NOT NULL,
  roll_no     TEXT NOT NULL UNIQUE,
  branch      TEXT NOT NULL,
  cgpa        NUMERIC(4,2) NOT NULL CHECK (cgpa BETWEEN 0 AND 10),
  backlogs    INT NOT NULL DEFAULT 0 CHECK (backlogs >= 0),
  skills      TEXT DEFAULT '',
  resume_path TEXT
);

CREATE TABLE IF NOT EXISTS companies (
  user_id     INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  website     TEXT,
  description TEXT
);

CREATE TABLE IF NOT EXISTS drives (
  id          SERIAL PRIMARY KEY,
  company_id  INT NOT NULL REFERENCES companies(user_id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  description TEXT DEFAULT '',
  package_lpa NUMERIC(6,2),
  location    TEXT DEFAULT '',
  deadline    TIMESTAMPTZ NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS eligibility_criteria (
  drive_id     INT PRIMARY KEY REFERENCES drives(id) ON DELETE CASCADE,
  branches     TEXT[] NOT NULL DEFAULT '{}',   -- empty = all branches
  min_cgpa     NUMERIC(4,2) NOT NULL DEFAULT 0,
  max_backlogs INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS applications (
  id         SERIAL PRIMARY KEY,
  drive_id   INT NOT NULL REFERENCES drives(id) ON DELETE CASCADE,
  student_id INT NOT NULL REFERENCES students(user_id) ON DELETE CASCADE,
  status     TEXT NOT NULL DEFAULT 'applied' CHECK (status IN ('applied','shortlisted','rejected','selected')),
  applied_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (drive_id, student_id)               -- blocks duplicate applications
);

CREATE TABLE IF NOT EXISTS rounds (
  id       SERIAL PRIMARY KEY,
  drive_id INT NOT NULL REFERENCES drives(id) ON DELETE CASCADE,
  seq      INT NOT NULL CHECK (seq >= 1),
  name     TEXT NOT NULL,
  UNIQUE (drive_id, seq)
);

CREATE TABLE IF NOT EXISTS round_results (
  id             SERIAL PRIMARY KEY,
  application_id INT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  round_id       INT NOT NULL REFERENCES rounds(id) ON DELETE CASCADE,
  result         TEXT NOT NULL CHECK (result IN ('pass','fail')),
  remarks        TEXT,
  UNIQUE (application_id, round_id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id         SERIAL PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message    TEXT NOT NULL,
  type       TEXT NOT NULL DEFAULT 'info',
  is_read    BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_drives_status_deadline ON drives(status, deadline);
CREATE INDEX IF NOT EXISTS idx_apps_student ON applications(student_id);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, is_read);

-- v7: profile photo (small cropped JPEG kept in the DB so it survives redeploys) and password reset
ALTER TABLE students ADD COLUMN IF NOT EXISTS avatar BYTEA;

CREATE TABLE IF NOT EXISTS password_resets (
  id         SERIAL PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,            -- sha256 of the emailed token; the token itself is never stored
  expires_at TIMESTAMPTZ NOT NULL,
  used       BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS idx_resets_user ON password_resets(user_id);

-- v8: company logo (small cropped JPEG kept in the DB)
ALTER TABLE companies ADD COLUMN IF NOT EXISTS logo BYTEA;
