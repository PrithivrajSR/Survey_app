# BloomSurvey backend

FastAPI + MySQL 8 API for the BloomSurvey app. The full design is in [../BACKEND_PLAN.md](../BACKEND_PLAN.md).

> **This repository is public.** Never commit `backend/.env`.
> Run `git status` before every push and make sure it doesn't show up.

## How the database works

Each of you runs **your own MySQL database on your own laptop**. GitHub carries the code, the
table definitions (migrations) and the sample data script, so both databases have the same tables
and start with the same sample data. Data you add later stays on your laptop and isn't shared.

## First-time setup (each person, on their own computer)

### 1. Install MySQL 8 (once)

**macOS** (with Homebrew):
```bash
brew install mysql
brew services start mysql     # starts now and on every login
```
The admin user is `root` with **no password**.

**Windows 11:**
1. Download **MySQL Community Server 8.4 LTS**, "Windows (x86, 64-bit), MSI Installer", from
   https://dev.mysql.com/downloads/mysql/ (click "No thanks, just start my download").
2. Run it and choose **Typical**. At the end, keep **Run MySQL Configurator** ticked.
3. In MySQL Configurator, keep the defaults (port `3306`, "Configure MySQL Server as a Windows Service",
   "Start the MySQL Server at System Startup"), set a **root password** and write it down.
4. Python, Node and Git can be installed in PowerShell with:
   `winget install -e --id Python.Python.3.12; winget install -e --id OpenJS.NodeJS.LTS; winget install -e --id Git.Git`
   Then close and reopen PowerShell.
5. The first time the API starts, Windows Firewall asks about Python: allow it on **Private networks**,
   or the phone can't reach the API.

### 2. Install Python packages (once)

You need Python 3.11 or 3.12.

```bash
cd backend
python3.12 -m venv .venv           # Windows: py -3.12 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

### 3. Create the database (once)

```bash
python -m scripts.setup_local_db
```

Press Enter to accept the defaults and type the MySQL root password when asked (on macOS just press Enter).
The script:
- creates the `bloomsurvey` database and a `bloom` user that can only use it,
- writes `backend/.env` with the connection details and a random login secret (never commit this file),
- creates the tables and loads the sample data.

To wipe your local database and start again: `python -m scripts.setup_local_db --reset`

### 4. After every `git pull`

```bash
alembic upgrade head
```

If your teammate changed the tables, this applies the same changes to your database.

Sample logins (password `Password123`, or the `SEED_PASSWORD` in `.env`):

| Role | Email |
|---|---|
| Maker | `admin@abcfoods.com` (ABC Foods Pvt Ltd) |
| Maker | `research@bloomsample.in` (Bloom Sample Research) |
| Contributor | `jane.doe@example.com` (Jane Doe, wallet ₹1,250) |
| Contributor | `user123@example.com`, `user456@…`, `user789@…`, `user999@…` |
| Admin | `admin@bloomsurvey.in` (processes withdrawals) |

## Password-reset emails

"Forgot Password" emails a 6-digit code, which the person enters on the Reset Password screen.
- **No email set up (the default):** the email, with its code, is printed in the terminal running
  `uvicorn`. That's enough for testing.
- **Real emails:** fill in the `SMTP_*` settings in `.env` (see `.env.example`; a Gmail App Password
  works), then restart the API.

Codes expire after 15 minutes and stop working after 5 wrong tries.

## Admin: paying withdrawals

Contributors' withdrawals wait as "requested" until an admin pays them by hand (for example a UPI
transfer) and marks them in the app. Log in with an admin account to see the Withdrawals screen:
- **Mark Paid** once the money is sent; the contributor is notified.
- **Failed** if it couldn't be sent; the amount goes back to their wallet and they're told why.

The sample data includes `admin@bloomsurvey.in`. To create a real admin account:

```bash
python -m scripts.create_admin
```

## Run the API

```bash
uvicorn app.main:app --reload --host 0.0.0.0
```

- Health check: http://localhost:8000/api/v1/health returns `{"status": "ok", "database": "ok"}` when the database is reachable.
- Interactive docs: http://localhost:8000/docs
- On a phone running Expo, use your laptop's network IP instead of `localhost`, e.g. `http://192.168.1.20:8000`.

## Connect the app

1. Start the API with `--host 0.0.0.0` (above).
2. Find your laptop's network IP (macOS: `ipconfig getifaddr en0`; Windows: `ipconfig`).
3. From the repository root: `npm install`, then
   `EXPO_PUBLIC_API_URL=http://<your-ip>:8000 npx expo start`
   (Windows PowerShell: `$env:EXPO_PUBLIC_API_URL="http://<your-ip>:8000"; npx expo start`).
4. The phone and laptop must be on the same Wi-Fi. Log in with a sample account from the table above.

Endpoint details for each area are in [docs/api/](docs/api/); the full list is also at http://localhost:8000/docs.

## Run the tests

```bash
pytest
```

The tests use a temporary SQLite file, so they never change your MySQL database.

## Changing the tables (migrations)

1. `git pull` first, then `alembic upgrade head`.
2. Edit the models in `app/models/`.
3. `alembic revision --autogenerate -m "short description"`
4. **Read the generated file** in `alembic/versions/`; autogenerate is not always right.
5. `alembic upgrade head`, then commit the migration together with the model change.

Tell each other before creating a migration. If two of you create one at the same time, `alembic heads` will show two heads; fix it with `alembic merge heads -m "merge"`.

Push the migration file together with the code that uses it, so your teammate's `alembic upgrade head` gives them the same tables.

## Alternative: MySQL in Docker

If you prefer Docker to installing MySQL: `docker compose up -d`, then set `DATABASE_URL` in `.env` to
`mysql+pymysql://bloom:bloom_local_pw@127.0.0.1:3306/bloomsurvey`, leave `DB_SSL_CA` empty,
and run `alembic upgrade head` and `python -m scripts.seed`.

## Folder layout

```
app/
  main.py        FastAPI app, CORS, routers under /api/v1
  config.py      settings read from .env
  database.py    engine and get_db() session dependency
  security.py    password hashing and login tokens
  models/        the 18 database tables
  deps.py        logged-in user and role checks
  routers/       API endpoints, one file per area
  schemas/       request and response shapes
  services/      business rules (wallet, reviews, participation, ...)
alembic/         migrations; versions/ holds one file per schema change
scripts/         setup_local_db.py (one-command setup), seed.py (sample data)
tests/
```
