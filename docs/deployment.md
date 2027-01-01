# Deployment

RepairStock runs on free plans only. This page shows where each part runs and how a
change gets to the shop.

| Part | Where | Updates |
| --- | --- | --- |
| Backend API | Render web service `repairstock-backend` (free), `render.yaml` | Every push to `main` (auto-deploy) |
| Database | MongoDB Atlas free cluster, database `repairstock` | — |
| Android app | Signed APK built by GitHub Actions (`.github/workflows/android-apk.yml`) | Every push to `main` that changes `frontend/` |
| Keep awake | A free cron-job.org job opens `/health` every 10 minutes, 9 AM to 10 PM | Runs on its own |

## Release flow

1. Commit on `main` and push.
2. Render rebuilds the backend (Dashboard → repairstock-backend → Events shows **Live**).
3. GitHub Actions builds the APK (Actions → Build Android APK). Download the
   `RepairStock-1.0.<run>` artifact and install it with
   `adb install -r RepairStock-1.0.<run>.apk`. It installs over the old app and keeps the data
   (the data lives on the server, not on the phone).
4. Add the change to `CHANGELOG.md`.

## Render (backend)

- Root directory `backend`, build `pip install -r requirements.txt`, start
  `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
- Environment (set in the dashboard, never in git): `MONGO_URL`, `DB_NAME=repairstock`,
  `SECRET_KEY`, `PHONE_PASSWORD_KEY` (optional), `ALLOW_DEFAULT_ADMIN_BOOTSTRAP`,
  `BOOTSTRAP_ADMIN_USERNAME`, `BOOTSTRAP_ADMIN_PASSWORD`, `CORS_ORIGINS`.
- Free plan limits: 750 instance hours a month per workspace (enough for one service running
  all month), sleeps after 15 minutes without requests (about a minute to wake), no outgoing
  email (SMTP is blocked).

## Keep awake (cron-job.org)

A job in the developer's cron-job.org account opens
`https://repairstock-backend-z890.onrender.com/health` so the server does not fall asleep
while the shop is open.

- Schedule `*/10 9-21 * * *`, time zone **Asia/Kolkata** (Advanced tab; it starts as UTC).
  Once somebody has opened the app in the morning, the server stays awake until about 10 PM:
  at most about 406 of the 750 hours in a month.
- The job keeps the server awake but did not wake it: on 2027-01-01 its visits from 9 AM on
  got 503 until the app was opened at 11:30. So the first opening of the day waits up to
  about a minute, and 503 in the History before that is expected.
- cron-job.org can switch a job off when it fails more than 25 times in a row, which is about
  1:10 PM on a day when nobody opens the app. Switch **Enable job** on again there.

## Render (website)

The same React app, served as a free Render **Static Site** (created by hand in the
dashboard, not from the Blueprint, so a Blueprint sync can never change the backend's
settings). It does not sleep and does not count against the one free web service.

- Root directory `frontend`, build `yarn install --frozen-lockfile && yarn build`,
  publish directory `build`, branch `main`, auto-deploy on.
- Environment: `REACT_APP_BACKEND_URL=https://repairstock-backend-z890.onrender.com`,
  `GENERATE_SOURCEMAP=false`, `NODE_VERSION=22`, `REACT_APP_VERSION=web`.
- Redirects/Rewrites: source `/*`, destination `/index.html`, action **Rewrite** (so links
  such as `/bills/12` open on refresh).
- Headers (path `/*`): `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`.
- `public/index.html` has `noindex, nofollow`, so search engines leave the login page out.
- The backend's `CORS_ORIGINS` is `*` (safe: the app sends a Bearer token, never cookies),
  so the website address needs no backend change.

## MongoDB Atlas

- Free cluster; the app needs a replica set (Atlas always is) for all-or-nothing saves.
- The free tier has no restorable backups. Back up with **Settings → Export my data** (see
  [runbook.md](runbook.md)).

## Android signing

- The release key (`repairstock-release.p12`) and its password live **outside the repo**
  (`%LOCALAPPDATA%\RepairStock\signing`). Keep a copy somewhere safe: every update must be
  signed with the same key, or Android refuses to install it over the old app.
- GitHub repository secrets: `ANDROID_KEYSTORE_BASE64` (the key file, base64) and
  `ANDROID_KEYSTORE_PASSWORD`.
- Package name `com.repairstock.app`. Version code = run number, version name = `1.0.<run>`.

## Local development (Windows)

```powershell
# Backend: always the project venv
cd backend
.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
.venv\Scripts\python.exe -m pytest          # throwaway test database on local MongoDB

# Frontend
cd frontend
yarn install
yarn start                                   # http://localhost:3000 -> http://localhost:8000
```

`backend/.env` (copy of `backend/.env.example`) holds the local settings. Never commit it.

## In-app update (phone app)

Every APK build is also published as a GitHub release of this repository
(APK + `latest.json`), using the workflow's own token (no extra secret).
The backend reads it at `/api/v1/app/latest` (setting `APP_RELEASES_REPO`,
default `Kureshimustakim/RepairStock`) at most once a minute, and the installed
app shows "New version ready · Update". The app asks when it starts and each time
it comes back to the screen.

This needs the repository to stay **public**: the app downloads the APK
without logging in to GitHub. If it is made private, updates stop (the app
keeps working); then publish to a separate public repository instead.
