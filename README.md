# Smart Campus Placement Portal (Agile / Scrum project)

React + Node/Express + PostgreSQL. Roles: Student, Company, TPO (admin).

## Setup (about 10 minutes)
Prerequisites: Node 18+, PostgreSQL 14+.

```bash
# 1. Database
createdb placement_portal
psql postgres://postgres:password@localhost:5432/placement_portal -f database/schema.sql

# 2. Backend
cd backend
cp .env.example .env        # edit DATABASE_URL and set a random JWT_SECRET (32+ chars; the server refuses to start otherwise)
npm install
npm run create-admin        # creates the TPO login from ADMIN_EMAIL / ADMIN_PASSWORD
npm run dev                 # http://localhost:5001

# 3. User portal: students + companies (new terminal)
cd frontend
npm install
npm run dev                 # http://localhost:5173

# 4. Admin portal: TPO only (new terminal)
cd admin-frontend
npm install
npm run dev                 # http://localhost:5174
```

Tests: `cd backend && npm test`

## Upgrading an existing database (v7)
v7/v8 add profile photos, company logos and password reset. Re-run the schema on every database you use (it is safe to repeat):
`psql "<DATABASE_URL>" -f database/schema.sql`

## Password reset emails
**Render free plan blocks SMTP (ports 25/465/587), so Gmail/SMTP will time out there.** Use Brevo's HTTPS API instead:
create a free Brevo account, verify your `MAIL_FROM` address under Senders, create an API key and set `BREVO_API_KEY` + `MAIL_FROM` on the backend.
SMTP still works locally and on paid Render instances.

The reset link is emailed, so set `SMTP_HOST/PORT/USER/PASS` and `MAIL_FROM` on the backend (Gmail works with an app password).
Also set `APP_URL` to the public URL of the user portal. Without SMTP the link is only printed in the server log (fine for local testing).
The TPO admin has its own "Forgot password?" on the admin portal; set `ADMIN_APP_URL` to the admin site's public URL.
Last resort if email is not set up: re-run `npm run create-admin` with a new `ADMIN_PASSWORD`.

## Demo flow
1. Register a student and a company (Register page).
2. Open the admin portal (port 5174), log in as TPO, then verify both accounts.
3. Company creates a drive with criteria, TPO approves it.
4. Student sees it under "Drives" (only if eligible), applies.
5. Company adds rounds, records pass/fail, shortlists/selects.
6. Student sees status and round results; TPO views reports and exports CSV.

## API summary
| Area | Endpoints |
|---|---|
| Auth | POST /api/auth/register, /login; GET /me |
| Student | GET/PUT /api/students/profile; POST /resume; GET /:userId/resume |
| Drives | POST /api/drives; GET /mine, /eligible, /pending; PATCH /:id/status; GET /:id/applicants; GET/POST /:id/rounds |
| Applications | POST /api/applications/drives/:id/apply; GET /mine; PATCH /:id/status; POST /:id/results |
| Admin | GET /api/admin/users/pending; PATCH /users/:id/verify; GET /reports/summary, /reports/export.csv |
| Notifications | GET /api/notifications; PATCH /read-all |
| Profile photo | GET/POST/DELETE /api/students/avatar |
| Company logo | GET/POST/DELETE /api/companies/logo; GET /api/companies/profile |
| Password reset | POST /api/auth/forgot-password, /reset-password |

## Security already built in
bcrypt hashing, JWT with role checks on the backend, helmet, rate limiting on auth, parameterised SQL,
PDF-only resume upload with size limit, UUID file names, CSV formula-injection protection,
TPO re-verification when academic data changes.

## Scrum evidence
Keep sprint backlog, burndown and retrospectives in /documentation (see the synopsis for the 5-sprint plan).

## Deploying on Render
Backend = Web Service (root `backend`), user portal and admin portal = two Static Sites
(roots `frontend` and `admin-frontend`, build `npm install && npm run build`, publish `dist`).
Set `VITE_API_URL` on both static sites to the backend URL, and `CLIENT_ORIGIN` on the backend to both site URLs.
