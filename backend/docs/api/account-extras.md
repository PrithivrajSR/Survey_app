# account-extras API (phase 6)

All paths are under `/api/v1` and need `Authorization: Bearer <token>`.
Times are UTC ISO strings ending in `Z`; money is a JSON number; rates are percentages (0-100, 1 decimal) or `null`
when there is nothing to divide by.

## Notifications (any logged-in user)

### GET /notifications?unread_only=false&limit=50
Newest first. `limit` 1-200 (default 50).
```json
[{"id": 12, "type": "reward", "title": "Reward Credited", "message": "₹20 added to your wallet.",
  "is_read": false, "created_at": "2026-12-13T09:30:00Z"}]
```
`type` is one of `survey`, `reward`, `deadline`, `verification`, `completion`, `admin`.

### GET /notifications/unread-count
```json
{"count": 3}
```

### POST /notifications/{id}/read
Marks one of your own as read and returns it (same shape as a list item). 404 if it isn't yours.

### POST /notifications/read-all
```json
{"message": "All notifications marked as read.", "updated": 3}
```

## Contributor activity

### GET /my/activity?tz_offset_minutes=330&limit=50 (contributor)
`tz_offset_minutes` (optional, default 0, range -720..840) is the phone's offset from UTC,
in JS: `-new Date().getTimezoneOffset()`. It decides which local day things fall on (timeline groups and streak).
`limit` caps the number of timeline items (default 50, max 200).
```json
{
  "stats": {"surveys_taken": 24, "total_earned": 1450.0, "current_streak": 5},
  "timeline": [
    {"date": "2026-12-13", "items": [
      {"id": "tx-41", "kind": "survey_reward", "title": "Reward for \"Shopping Preferences\"",
       "amount": 20.0, "at": "2026-12-13T09:00:00Z"},
      {"id": "resp-77", "kind": "survey_completed", "title": "Completed \"Shopping Preferences\"",
       "amount": null, "at": "2026-12-13T08:00:00Z"}
    ]}
  ]
}
```
- `surveys_taken`: responses you have submitted (any status after submitting).
- `total_earned`: sum of `survey_reward` + `bonus` wallet transactions.
- `current_streak`: consecutive local days, ending today or yesterday, with at least one submitted response. 0 if none.
- `timeline`: groups newest day first (`date` is the local date), items newest first.
  `kind` is `survey_completed` (amount null) or a wallet transaction type:
  `survey_reward`, `bonus`, `withdrawal`, `voucher`, `refund` (amount signed: negative = money out).

### GET /leaderboard (any logged-in user)
Top 10 contributors by total earned (survey_reward + bonus), all time. Names are "First L.".
Equal totals share a rank. `me` is the caller's own row when the caller is a contributor (else `null`),
even if outside the top 10.
```json
{
  "entries": [
    {"rank": 1, "name": "Sarah M.", "total_earned": 4250.0, "is_me": false},
    {"rank": 2, "name": "Jane D.", "total_earned": 3450.0, "is_me": true}
  ],
  "me": {"rank": 2, "name": "Jane D.", "total_earned": 3450.0, "is_me": true}
}
```

## Company analytics

### GET /company/analytics?days=30 (maker)
`days` must be 7, 30, 90 or 365 (default 30; anything else is 400). The period is the last `days` UTC days including today.
Own company only.
```json
{
  "days": 30,
  "period_start": "2026-11-14",
  "responses_received": 120,
  "approved": 80,
  "rejected": 10,
  "approval_rate": 88.9,
  "started": 150,
  "completion_rate": 80.0,
  "series_unit": "week",
  "series": [{"label": "14 Nov", "start": "2026-11-14", "responses": 30}],
  "top_surveys": [
    {"id": 3, "title": "Customer Feedback", "status": "active", "responses": 60,
     "approved_total": 40, "target_responses": 100, "target_percent": 40.0}
  ]
}
```
- `responses_received`: responses to your surveys submitted in the period.
- `approved` / `rejected`: of those, how many are now approved / rejected.
  `approval_rate` = approved / (approved + rejected).
- `started`: responses started in the period; `completion_rate` = how many of those were submitted / started.
- `series`: responses received per bucket, oldest first. 7 days → 7 daily buckets; 30 and 90 days → weekly;
  365 days → 30-day buckets (`series_unit` = `day`, `week` or `month`). The last bucket may be shorter.
- `top_surveys`: up to 5 surveys with the most responses in the period. `approved_total` and
  `target_percent` (approved_total / target, capped at 100, `null` without a target) are all-time progress.

## Profiles (owner only)

### GET /company/profile (maker) · PUT /company/profile
```json
{"id": 5, "company_name": "ABC Foods", "industry": "Food", "email": "admin@abc.com", "phone": "9876543210",
 "website": "https://abc.com", "address": "...", "bio": "...", "logo_url": "/uploads/logos/ab12.png",
 "verification_status": "pending"}
```
PUT body: `company_name` (required, non-blank) and any of `industry`, `phone` (10 digits, spaces allowed,
empty clears it), `website`, `address`, `bio`. Fields you leave out are unchanged. `email`, `logo_url`
and `verification_status` are read-only (ignored). Returns the profile.

### POST /company/profile/logo (maker)
Multipart, field `file` (jpeg/png/webp, max 5 MB). Replaces the old logo. Returns the profile.

### GET /me/profile (contributor) · PUT /me/profile
```json
{"id": 8, "full_name": "Jane Doe", "email": "jane@x.com", "phone": "9876543210", "dob": "1999-04-02",
 "gender": "Female", "location": "Chennai", "education": "B.Tech", "occupation": "Engineer",
 "interests": ["Technology", "Food"], "avatar_url": null, "wallet_balance": 120.0}
```
PUT body: `full_name` (required) and any of `phone`, `dob` (`YYYY-MM-DD`, in the past), `gender`, `location`,
`education`, `occupation`, `interests` (list of strings, max 20). Left-out fields are unchanged.
`email`, `avatar_url`, `wallet_balance` are read-only.

### POST /me/profile/avatar (contributor)
Multipart, field `file` (image). Returns the profile.

## Preferences

### GET/PUT /company/preferences (maker), GET/PUT /me/preferences (contributor)
```json
{"notification_prefs": {"surveyApproval": true, "responseTarget": true, "lowBudget": true,
   "deadlineReminder": true, "newResponses": false, "aiReport": true, "paymentAlert": true,
   "verificationAlert": true},
 "privacy_prefs": {},
 "custom_settings": [{"id": "1702", "name": "Department", "type": "text", "value": "Sales"}]}
```
Contributor defaults: `notification_prefs` = `{"push": true, "email": false, "sms": true}`,
`privacy_prefs` = `{"publicProfile": true, "dataSharing": false}`.
PUT: send any of the three fields; each one sent replaces the stored value. Toggle values must be booleans;
unknown toggle keys are dropped. `custom_settings` items: `id` (string), `name` (1-60 chars),
`type` `text|number|toggle`, `value` (string for text, number for number, boolean for toggle); max 50.
Returns the full preferences with defaults filled in.

### GET /company/alert-rules (maker) · POST /company/alert-rules · DELETE /company/alert-rules/{id}
```json
[{"id": 2, "rule_type": "response_percent", "threshold": 80.0, "created_at": "2026-12-13T09:00:00Z"}]
```
POST body `{"rule_type": "response_percent|budget_below|deadline_days|valid_responses", "threshold": 80}`;
threshold > 0, and at most 100 for `response_percent`. Max 20 rules. Returns the rule (201).
DELETE returns `{"message": ...}`; 404 for another company's rule.

## Support tickets (any logged-in user)

### GET /support/tickets
Your own tickets, newest first.
```json
[{"id": 1024, "code": "TKT-1024", "topic": "Payment", "message": "...", "status": "pending",
  "created_at": "2026-12-13T09:00:00Z", "updated_at": "2026-12-13T09:00:00Z"}]
```

### POST /support/tickets
Body `{"topic": "Payment", "message": "..."}` (both required; topic up to 60 chars, message up to 5000).
Returns the ticket (201).

Password change and account deletion are in auth: `POST /auth/change-password`, `DELETE /auth/me`.
