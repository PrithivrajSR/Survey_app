# Participation API (phase 4, agent: participation)

All paths are under `/api/v1`. Auth: `Authorization: Bearer <token>`.
Money is a JSON number, times are ISO 8601 UTC with `Z`, enums are their string values.

**Open survey** = `status == "active"`, `ends_at` is null or in the future, and approved responses
< `target_responses` (null target = no limit).

## Shared shapes

`SurveyCard` (used in every list):
```json
{
  "id": 12, "title": "Food Habits Survey", "description": "…",
  "category": {"id": 3, "name": "Food & Beverage", "icon": "🍔"},
  "reward_per_response": 20.0, "estimated_minutes": 5,
  "ends_at": "2026-12-31T00:00:00Z", "published_at": "2026-12-01T10:00:00Z",
  "company_name": "Research Co", "question_count": 4
}
```

`Progress`: `{"answered_count": 2, "question_count": 4, "progress_percent": 50}`

`ResponseState` (returned by start, save and submit):
```json
{"id": 41, "survey_id": 12, "status": "in_progress",
 "started_at": "2026-12-13T09:00:00Z", "submitted_at": null,
 "reward_per_response": 20.0, "progress": {"answered_count": 2, "question_count": 4, "progress_percent": 50}}
```

## Endpoints

### GET /categories — any logged-in user
`[{"id": 1, "name": "Education", "icon": "🎓"}, …]` sorted by name.

### GET /surveys?category=&q= — contributor
Open surveys the contributor has **not started**, newest first. `category` = id or name
(case-insensitive; `All` or empty = no filter). `q` searches title, description, company and
category name. Returns `SurveyCard[]`.

### GET /surveys/recommended — contributor
Same filter; surveys whose category is in the profile's `interests` first, then highest reward. Max 5.

### GET /surveys/recent — contributor
Same filter; newest `published_at` first. Max 5.

### GET /surveys/{id} — contributor
404 unless the survey is active or the contributor already has a response to it.
```json
{ …SurveyCard fields…,
  "is_open": true,
  "questions": [
    {"id": 90, "position": 1, "type": "single", "text": "How often…?", "is_required": true,
     "options": [{"id": 300, "position": 1, "text": "Daily"}, …]},
    {"id": 91, "position": 2, "type": "rating", "text": "Rate…", "is_required": true, "options": []}
  ],
  "my_response": null  // or:
  // {"id": 41, "status": "in_progress", "started_at": "…", "submitted_at": null,
  //  "progress": {…},
  //  "answers": [{"question_id": 90, "option_ids": [300], "text": null, "rating": null},
  //              {"question_id": 91, "option_ids": [], "text": null, "rating": 4}]}
}
```
Question types: `single`, `multiple`, `rating` (1–5), `text`.

### POST /surveys/{id}/start — contributor
Creates the `in_progress` response, or returns the existing one (any status) if the contributor
already has one. Returns `ResponseState`. 409 if the survey isn't open (closed, expired or target
reached) and no response exists yet; 404 for drafts / unknown ids.

### PUT /my/responses/{id}/answers — contributor (owner only)
Saves progress. Replaces the saved answers **only for the questions sent**.
```json
{"answers": [
  {"question_id": 90, "option_ids": [300]},
  {"question_id": 91, "rating": 4},
  {"question_id": 92, "option_ids": [310, 312]},
  {"question_id": 93, "text": "I cook at home most days."}
]}
```
- Send the field matching the question type only. Sending none (all null) clears that answer.
- `single`: exactly 1 option; `multiple`: any options of that question (`[]` clears);
  `rating`: 1–5; options must belong to the question.
- 400 on invalid input, 404 if not your response, 409 if the response isn't `in_progress` or the
  survey has closed/expired.
Returns `ResponseState`.

### POST /my/responses/{id}/submit — contributor (owner only)
400 if a required question is unanswered. Sets `submitted_at`, status becomes `submitted`, or
`flagged` when the response looks obviously poor (decision 1):
- finished in under 25% of `estimated_minutes` (measured from `started_at`);
- a required text answer has fewer than 2 letters/digits;
- 3+ single-choice questions answered and the same option position picked for all of them.

When auto-flagged, `review_feedback` is set to `"Automatically flagged: <reasons>."` (for the
maker's review screen). Sends the contributor a `completion` notification.
Returns `ResponseState` (status `submitted` or `flagged`).

### GET /my/surveys?tab=ongoing|completed|pending — contributor
- `ongoing` = `in_progress`, `completed` = `approved`, `pending` = `submitted`, `under_review`, `flagged`.
  (Rejected responses are not listed here; see rewards' `GET /my/responses`.)
```json
[{"response_id": 41, "status": "in_progress", "started_at": "…", "submitted_at": null,
  "reviewed_at": null, "progress": {"answered_count": 2, "question_count": 4, "progress_percent": 50},
  "survey": { …SurveyCard… }}]
```
Most recently updated first.
