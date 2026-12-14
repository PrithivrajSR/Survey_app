# BloomSurvey backend plan

FastAPI + MySQL backend for the BloomSurvey Expo app. This is a plan only; nothing here is built yet.

---

## 1. Where the app is today

The app is front-end only. Every screen uses hard-coded sample data, and nothing is sent to a server.

| Area | Screens | What the backend must supply |
|---|---|---|
| Accounts | `LoginScreen`, `RegisterScreen` | Register (contributor or maker, maker uploads a GST file), login, forgot password |
| Company profile and settings | `CompanyProfileScreen`, `SettingsScreen` | Company details, logo, password change, 8 notification toggles, alert rules, custom settings |
| Creating surveys | `CreateSurveyScreen`, `DraftSurveysScreen` | Title, description, question type, target, reward per response, questions and options, saving drafts, publishing |
| Managing surveys | `MySurveysScreen`, `PublishedSurveysScreen`, `DashboardScreen` | Lists by status (active, closed, draft), response count against target, end date, share link, edit, duplicate, delete |
| Reviewing responses | `ResponsesScreen`, `AnalyticsScreen` | Responses with their answers, completed or flagged, CSV export, figures by time range, top surveys |
| Finding surveys | `UserDashboardScreen`, `DiscoverSurveysScreen` | Categories, recommended and new surveys, time estimate, reward |
| Taking surveys | `SurveyParticipationScreen`, `SurveyQuestionsScreen`, `UserMySurveysScreen` | Questions of 4 kinds (single, multi, rating, text), saving progress, submitting, ongoing, completed and pending lists |
| Contributor's responses | `UserResponsesScreen` | Status (submitted, under review, approved, rejected), reward status, feedback or reason for rejection |
| Rewards | `UserRewardsScreen`, `MyActivityScreen` | Balance, transaction history, UPI withdrawal (minimum ₹100), vouchers, streak, leaderboard |
| Other | `UserProfileScreen`, `UserSettingsScreen`, `UserNotificationsScreen`, `*HelpSupportScreen` | Profile, preferences, notifications, support tickets, password change, delete account |

**Mismatches in the front end that the backend should settle:**
- **Role names differ.** Register uses `contributor` and `maker`, but Login uses `user` and `company`. The backend should use a single set, `contributor` / `maker` / `admin`, and the login role picker can be removed because the server knows each account's role.
- **Question type is stored in two different ways.** `CreateSurveyScreen` sets one type for the whole survey, but `SurveyParticipationScreen` gives each question its own type. **The database stores a type on each question.** The create screen can carry on setting every question to the same type.
- **Only one draft can be saved.** Drafts sit in a single AsyncStorage key (`resumeDraft`), so saving a second draft overwrites the first. With the backend, drafts become survey rows with `status = draft`.
- **Survey and question IDs are generated on the phone** (`Date.now()`). The database should assign them instead.

---

## 2. Tech stack

| Purpose | Choice |
|---|---|
| Web framework | FastAPI |
| Database | MySQL 8 |
| ORM | SQLAlchemy 2.0, synchronous for simplicity, with the PyMySQL driver |
| Schema changes (migrations) | Alembic |
| Request and response validation | Pydantic v2, with `pydantic-settings` to read `.env` |
| Authentication | JWT access tokens (PyJWT), passwords hashed with bcrypt |
| File uploads (logo, avatar, GST file) | Local `uploads/` folder during development; Cloudinary or S3 later (see section 6) |
| Tests | pytest with FastAPI's `TestClient` |
| Python version | 3.11 or later |

---

## 3. Folder structure

Keep the backend in the same GitHub repository, in its own folder:

```
Survey_app/
├── App.js, src/ ...            ← existing Expo app (unchanged)
├── backend/
│   ├── app/
│   │   ├── main.py             ← creates the FastAPI app, CORS, routers
│   │   ├── config.py           ← Settings read from .env
│   │   ├── database.py         ← engine, SessionLocal, get_db dependency
│   │   ├── security.py         ← password hashing, JWT, get_current_user, require_role
│   │   ├── models/             ← SQLAlchemy tables (user.py, survey.py, response.py, wallet.py ...)
│   │   ├── schemas/            ← Pydantic request/response models
│   │   ├── routers/            ← auth.py, companies.py, surveys.py, participation.py,
│   │   │                          responses.py, wallet.py, notifications.py, support.py, analytics.py
│   │   └── services/           ← business rules (publishing, approving, paying rewards)
│   ├── alembic/                ← migration scripts, committed to git
│   ├── alembic.ini
│   ├── scripts/seed.py         ← loads the app's current sample data into the DB
│   ├── tests/
│   ├── requirements.txt
│   ├── .env.example            ← committed: variable names, no real values
│   ├── .env                    ← NOT committed: real DB password and JWT secret
│   └── docker-compose.yml      ← optional local MySQL for offline work
└── BACKEND_PLAN.md
```

---

## 4. Database design

All money is stored as `DECIMAL(10,2)` (rupees), never as a float. Every table has `created_at`, and tables that get edited also have `updated_at`.

### Accounts
- **users**: `id`, `email` (unique), `phone`, `password_hash`, `role` ENUM(`contributor`, `maker`, `admin`), `is_active`, `created_at`
- **contributor_profiles** (one per contributor): `user_id` (PK and FK), `full_name`, `dob`, `gender`, `location`, `education`, `occupation`, `interests` (JSON list), `avatar_url`, `wallet_balance` DECIMAL
- **companies** (one per maker): `user_id` (PK and FK), `company_name`, `industry`, `website`, `address`, `bio`, `logo_url`, `gst_document_url`, `verification_status` ENUM(`pending`, `verified`, `rejected`)
- **user_preferences**: `user_id`, `notification_prefs` JSON (push, email, sms, or the company's 8 toggles), `privacy_prefs` JSON, `custom_settings` JSON
- **company_alert_rules**: `id`, `company_id`, `rule_type` ENUM(`response_percent`, `budget_below`, `deadline_days`, `valid_responses`), `threshold`
- **password_reset_tokens**: `id`, `user_id`, `token_hash`, `expires_at`, `used_at`

### Surveys
- **categories**: `id`, `name`, `icon` (Shopping, Technology, Lifestyle, Education ...)
- **surveys**: `id`, `company_id`, `category_id`, `title`, `description`, `status` ENUM(`draft`, `active`, `closed`), `reward_per_response`, `target_responses`, `estimated_minutes`, `ends_at`, `published_at`, `share_slug` (unique, for the share link), `draft_step` (the creation step to reopen a draft at)
- **questions**: `id`, `survey_id`, `position`, `type` ENUM(`single`, `multiple`, `rating`, `text`), `text`, `is_required`
- **question_options**: `id`, `question_id`, `position`, `text`

### Responses
- **responses**: `id`, `survey_id`, `contributor_id`, `status` ENUM(`in_progress`, `submitted`, `under_review`, `approved`, `rejected`, `flagged`), `started_at`, `submitted_at`, `reviewed_at`, `review_feedback`. UNIQUE(`survey_id`, `contributor_id`) so each person answers a survey once.
- **answers**: `id`, `response_id`, `question_id`, `option_id` (for single and multiple choice; a multiple-choice question gets one row per ticked option), `text_value`, `rating_value`

### Money
- **wallet_transactions** (the ledger; rows are never edited or deleted): `id`, `user_id`, `type` ENUM(`survey_reward`, `bonus`, `withdrawal`, `voucher`, `refund`), `amount` (positive for credits, negative for debits), `reference_type` + `reference_id` (for example `response`, 42), `description`
- **withdrawals**: `id`, `user_id`, `amount`, `upi_id`, `status` ENUM(`requested`, `paid`, `failed`), `processed_at`
- **vouchers**: `id`, `name`, `cost`, `icon`, `is_active`
- **voucher_redemptions**: `id`, `user_id`, `voucher_id`, `code`, `created_at`

### Other
- **notifications**: `id`, `user_id`, `type` ENUM(`survey`, `reward`, `deadline`, `verification`, `completion`, `admin`), `title`, `message`, `is_read`
- **support_tickets**: `id`, `user_id`, `topic`, `message`, `status` ENUM(`pending`, `resolved`). The ticket label `TKT-1024` is built from `id`.

**Calculated rather than stored:** the streak, leaderboard, "Surveys Taken", "Total Earned" and analytics figures are worked out from `responses` and `wallet_transactions` with queries. Add a summary table later only if those queries become slow.

### Business rules (enforced on the server, never trusted from the app)
1. Only `maker` accounts can create surveys, and only for their own company. Only `contributor` accounts can answer them.
2. A survey can be published only if it has a title, at least one question, a target and a reward. Once published, its questions cannot be edited.
3. A survey closes automatically when it reaches `target_responses` approved responses or passes `ends_at`.
4. Approving a response does three things **in a single database transaction**: it sets the status to `approved`, adds a `survey_reward` row to the ledger, and updates `wallet_balance`. A response can be paid only once.
5. A withdrawal or voucher locks the wallet row (`SELECT … FOR UPDATE`) and checks the balance, so two quick taps cannot overdraw it. The minimum withdrawal is ₹100.
6. Each contributor gets one response per survey. Progress saved partway through goes into the same row while it is `in_progress`.

---

## 5. API endpoints

All endpoints sit under `/api/v1`. Every endpoint except register, login and forgot-password needs the header `Authorization: Bearer <token>`.

**Auth**
- `POST /auth/register`: multipart form, because makers upload the GST file
- `POST /auth/login` → `{ access_token, user: { id, role, name } }`
- `GET /auth/me`
- `POST /auth/change-password`
- `POST /auth/forgot-password`, `POST /auth/reset-password`
- `DELETE /auth/me`: delete account

**Company (maker)**
- `GET/PUT /company/profile`, `POST /company/profile/logo`
- `GET/PUT /company/preferences`, plus `GET/POST/DELETE /company/alert-rules`
- `GET /company/dashboard`: summary figures
- `GET /company/surveys?status=draft|active|closed&q=`
- `POST /company/surveys`: create a draft
- `GET/PUT/DELETE /company/surveys/{id}`: PUT replaces the full question list, and only while the survey is a draft
- `POST /company/surveys/{id}/publish`, `/close`, `/duplicate`
- `GET /company/surveys/{id}/share-link`
- `GET /company/responses?survey_id=&status=&q=`, `GET /company/responses/{id}`
- `POST /company/responses/{id}/approve`, `/reject` (body: `feedback`), `/flag`
- `GET /company/responses/export.csv?survey_id=`
- `GET /company/analytics?days=7|30|90|365`

**Contributor**
- `GET/PUT /me/profile`, `POST /me/profile/avatar`, `GET/PUT /me/preferences`
- `GET /categories`
- `GET /surveys?category=&q=`: active surveys the contributor has not taken yet
- `GET /surveys/recommended`, `GET /surveys/recent`
- `GET /surveys/{id}`: the survey and its questions
- `POST /surveys/{id}/start` → creates the `in_progress` response
- `PUT /my/responses/{id}/answers`: save progress
- `POST /my/responses/{id}/submit`
- `GET /my/surveys?tab=ongoing|completed|pending`
- `GET /my/responses?status=`
- `GET /my/wallet` → balance and transaction history
- `POST /my/wallet/withdraw` (body: `amount`, `upi_id`)
- `GET /vouchers`, `POST /vouchers/{id}/redeem`
- `GET /my/activity`, `GET /leaderboard`

**Shared**
- `GET /notifications`, `POST /notifications/{id}/read`, `POST /notifications/read-all`
- `GET/POST /support/tickets`
- `GET /health`: checks that the database can be reached

FastAPI generates interactive API docs at `http://<host>:8000/docs`, so you can try every endpoint there without a separate tool.

---

## 6. Sharing the database with your friend

**GitHub shares code, not the database.** If MySQL runs on your laptop, your friend cannot reach it from their own machine. The plan below has two parts.

### A. Keep the database *structure* in git (both of you need this)
- Every change to the tables is an **Alembic migration** in `backend/alembic/versions/`, committed to git.
- After `git pull`, run `alembic upgrade head` and your tables match your friend's.
- `scripts/seed.py` fills an empty database with the sample data currently in the screens (the "ABC Foods" company, "Jane Doe", the sample surveys), so the app looks the same as it does now.
- **Rule:** before writing a new migration, pull first, then tell each other. Two migrations written at the same time branch the history and have to be merged with `alembic merge`.

### B. Each person has their own local MySQL (chosen approach)
Each of you installs MySQL 8 and runs `python -m scripts.setup_local_db` once (see `backend/README.md`). It creates the `bloomsurvey` database and a limited `bloom` user, writes `backend/.env`, builds the tables and loads the sample data.

- Both databases have the same tables (from migrations) and the same starting data (from the seed script). Anything added afterwards stays on that laptop.
- `backend/.env` is created by the script on each laptop and is **never committed**. Nothing secret needs to be sent between you.
- **Never commit `.env`.** Anything pushed to GitHub, even if deleted later, can be read by everyone because the repository is public.
- If you later want to share data (for example, to test the app together on one API), add a hosted MySQL then. TiDB Cloud Starter is a free MySQL-compatible option; Aiven's free MySQL plan was retired in November 2026. Only `DATABASE_URL` in `.env` would change.

### C. Alternative: MySQL in Docker
`backend/docker-compose.yml` starts MySQL 8 in Docker for anyone who prefers that to installing MySQL.

### `.gitignore` additions
```
backend/.env
backend/uploads/
**/__pycache__/
.venv/
node_modules/
.expo/
```
The repository currently tracks the `.expo/` folder. It should be removed from git with `git rm -r --cached .expo` (this keeps the local copy).

### Uploaded files
Logos, avatars and GST files saved to `backend/uploads/` stay on the computer that runs the API, so they stay on the laptop that uploaded them, just like the data. That's fine early on. Before testing together, move uploads to a cloud store such as Cloudinary (free plan) or S3, and keep only the URL in MySQL.

---

## 7. Connecting the Expo app

- Add `src/api/client.js`. It reads the base URL from `EXPO_PUBLIC_API_URL`, attaches the token to each request, and sends the user to Login on a 401 response.
- Store the token with `expo-secure-store` (a new dependency). AsyncStorage works too but is not encrypted.
- **On a real phone, `localhost` means the phone itself.** Set `EXPO_PUBLIC_API_URL=http://<your-laptop-LAN-IP>:8000` and start the API with `uvicorn app.main:app --host 0.0.0.0`. Your friend uses their own IP. If you later deploy the API (Render, Railway), both of you use that one URL.
- Replace each screen's hard-coded data with API calls in the order of the phases below. Add loading and error states as you go.

---

## 8. Build order

**Status (14 Dec 2026):** phases 1–6 are built and tested (144 backend tests), plus parts of phase 7: password-reset codes by email (SMTP), company alert rules, and an admin screen for paying withdrawals. Still to do from phase 7: real UPI/voucher payouts, other admin tools, and putting the API online. The app has only been syntax-checked, not run on a device yet.

Each phase ends with something that works end to end.

1. **Setup:** `backend/` skeleton, config, DB connection, Alembic, `/health`, `scripts/setup_local_db.py`, `.env.example`, `.gitignore`, seed script. *Done when both of you can run the API against your own local database.*
2. **Accounts:** register, login, `/auth/me`, role checks; Login and Register connected to the API. *Done when a contributor and a maker each land on the right dashboard after a real login.*
3. **Surveys (maker):** create and edit drafts, publish, close, duplicate, delete, list by status. Connects Create, Draft, My Surveys and Published.
4. **Taking surveys (contributor):** discover, start, save progress, submit. Connects User Dashboard, Discover, Participation and User My Surveys.
5. **Review and rewards:** maker approves, rejects or flags responses; the wallet ledger, withdrawals and vouchers. Connects Responses, User Responses and Rewards.
6. **The rest:** profiles, uploads, preferences, notifications (created by events such as approvals and new surveys), support tickets, analytics, activity, streak, leaderboard, CSV export.
7. **Later:** admin role and approval screens, password-reset emails, real UPI and voucher payouts, deployment, rate limiting.

Write pytest tests from phase 2 onward, at least for auth, role checks, and the approval and wallet rules.

---

## 9. Recommended decisions (to agree between the two of you)

1. **Who approves responses: the maker.** Each company reviews responses to its own surveys, because it is the only one that knows what a good answer looks like. To save effort, the server automatically marks a response `flagged` when it is obviously poor: finished much faster than `estimated_minutes`, empty text answers, or the same option picked for every question. The admin role waits until phase 7, but `role = admin` already exists in the `users` table, so adding it later needs no database change.
2. **No admin approval for new surveys.** Publishing makes a survey `active` straight away. An approval step can come later by adding a `pending_review` status.
3. **No company budget for now.** Show the estimated cost (`target × reward`, already calculated in `CreateSurveyScreen`) but take no deposit. Company payments are a separate project (payment gateway, invoices, GST). Until then, hide the "low budget" and "payment" alerts in Settings.
4. **Withdrawals and vouchers are manual.** A withdrawal is saved as `requested`, and one of you marks it `paid` in the database. Voucher codes are placeholders. No real money moves while you are developing.
5. **The repository is public (owned by PrithivrajSR, with collaborators).** Everything pushed can be read by anyone, including the full commit history. So:
   - `backend/.env` and `backend/certs/` go in `.gitignore` **before** the first backend commit.
   - Before each push, run `git status` and check that no `.env` file is listed.
   - In the GitHub repository settings, turn on **Secret scanning** and **Push protection**. Push protection blocks pushes that look like they contain passwords.
   - Give the cloud database a strong password and, if the provider allows it, accept connections only from your IP addresses.
   - Use a different `JWT_SECRET` in production than in development.
   - If a secret is ever pushed, change it straight away. Deleting the file afterwards is not enough.
   - Optional: only the owner can change visibility. If the repository doesn't need to be public (for example for a portfolio), making it private is free and still allows collaborators.
