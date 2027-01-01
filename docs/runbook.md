# Runbook

What to do when something needs fixing. All scripts run from `backend/` with the project
venv, and read `MONGO_URL` and `DB_NAME` from `backend/.env`. Put the production values
there only while you run the script, and never paste them in chat or commit them.

## The app says "Waking server…" for a long time

The free Render server sleeps after 15 minutes without requests and takes about a minute
to wake. The first opening of the day always waits for that. Afterwards a cron-job.org job
keeps it awake until about 10 PM ([deployment.md](deployment.md)). If the app is slow to open
several times a day, look at that job first: it should be enabled and say 200 OK since the
first opening. It can be switched off by itself after a day when the shop was closed.

If waking takes longer than two minutes:

1. Open `https://repairstock-backend-z890.onrender.com/health` in a browser.
2. If it does not answer, open the Render dashboard → repairstock-backend → **Logs**.
3. If the logs show a crash, **Manual Deploy → Deploy latest commit**, or roll back to the
   last working deploy.

## The owner forgot the password

```powershell
.venv\Scripts\python.exe scripts\reset_owner_password.py
```

It asks for the new password (twice), checks it is strong, saves it and clears any login lock.

## The owner is locked out ("Too many wrong passwords")

After 5 wrong passwords in 15 minutes, that device's internet address is locked for 15
minutes, whatever username was typed. The account itself is never locked, so the owner can
still log in from another phone or computer. Wait, or run the reset script above, which
also clears every lock.

## Back up the data

In the app: **Settings → Export my data**. The zip holds CSV files for Excel and a
`backup/` folder with a full copy. Keep it safe (Google Drive, or send it to yourself on
WhatsApp). The app reminds on Home after 7 days without a backup.

## Restore the data

Only into an **empty** database (the script refuses otherwise):

1. In Atlas, create a new empty database (or drop the broken one).
2. Put its `MONGO_URL` and `DB_NAME` in `backend/.env`.
3. Run:

   ```powershell
   .venv\Scripts\python.exe scripts\restore_backup.py C:\path\to\repairstock-data-YYYY-MM-DD.zip
   ```

4. Point Render at that database (`DB_NAME`) if it changed, and restart the service.
5. The owner login is not in the backup: Render recreates it from `BOOTSTRAP_ADMIN_*`, or use
   the reset script.

## A wrong entry was saved

Nothing is edited or deleted. Use **Cancel** on the bill, payment or entry: it adds
reversing entries and the original stays in the history. Wrong opening balances (retailer,
supplier, Cash, GPay) are corrected from their Edit / Opening setup screens, which add a
correction entry.

## The APK will not install over the old app

It was signed with a different key. Build it again with the release key (GitHub secrets).
Never uninstall the old app to get around this.
