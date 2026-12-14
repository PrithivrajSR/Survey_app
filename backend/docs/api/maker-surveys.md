# Maker surveys API (phase 3, agent: maker-surveys)

All paths are under `/api/v1`. Every endpoint needs a **maker** token (`MakerUser`):
contributors get **403**. A maker only sees their own company's surveys; another company's
survey id gives **404**.

Code: `app/routers/company_surveys.py`, `app/schemas/surveys.py`, `app/services/surveys.py`.

## Reusable service functions (`app/services/surveys.py`)
- `close_expired_surveys(db, company_id=None) -> int`: sets every `active` survey whose
  `ends_at` has passed to `closed` (with `closed_at`). Pass `company_id` to limit it to one
  company. Commits nothing; call `db.commit()` yourself. Returns how many were closed.
- `close_survey(survey)`: sets `status=closed`, `closed_at=utcnow()` (no commit). Rewards can use
  it when the target is reached.
- `COUNTED_RESPONSE_STATUSES`: response statuses that count as "a response"
  (submitted, under_review, approved, rejected, flagged; i.e. everything except `in_progress`).
- `response_counts(db, survey_ids) -> dict[int, int]`.

## Shapes

`SurveySummary` (used by lists):
```json
{
  "id": 12, "title": "Coffee habits", "description": "…", "status": "active",
  "category_id": 2, "category_name": "Lifestyle",
  "reward_per_response": 20.0, "target_responses": 100, "estimated_minutes": 5,
  "response_count": 37, "question_count": 6, "estimated_cost": 2000.0,
  "ends_at": "2027-01-12T10:00:00Z", "published_at": "2026-12-13T10:00:00Z", "closed_at": null,
  "created_at": "2026-12-10T09:00:00Z", "updated_at": "2026-12-13T10:00:00Z",
  "draft_step": null, "share_slug": "k3J9x2ab"
}
```
`estimated_cost` = target × reward (0 when either is missing). `response_count` counts responses that
are not `in_progress`.

`SurveyDetail` = `SurveySummary` + `questions`:
```json
"questions": [
  { "id": 51, "position": 1, "type": "single", "text": "How often?", "is_required": true,
    "options": [ { "id": 301, "position": 1, "text": "Daily" }, { "id": 302, "position": 2, "text": "Weekly" } ] },
  { "id": 52, "position": 2, "type": "text", "text": "Anything else?", "is_required": false, "options": [] }
]
```
Question `type`: `single`, `multiple`, `rating`, `text`. The CreateSurvey screen's single type maps
`multiple→single`, `checkbox→multiple`, `rating→rating`, `open→text`.

## Endpoints

### GET /company/dashboard
```json
{
  "counts": { "draft": 2, "active": 3, "closed": 5, "total": 10 },
  "total_responses": 412,
  "awaiting_review": 9,
  "estimated_total_cost": 18500.0,
  "rewards_paid": 5200.0,
  "active_surveys": [
    { "id": 12, "title": "Coffee habits", "response_count": 37, "target_responses": 100,
      "reward_per_response": 20.0, "ends_at": "2027-01-12T10:00:00Z" }
  ]
}
```
`awaiting_review` = responses with status submitted, under_review or flagged.
`estimated_total_cost` = sum of target × reward over active and closed surveys.
`rewards_paid` = sum of the survey's reward over approved responses.
Closes expired surveys first.

### GET /company/surveys?status=draft|active|closed&q=
`SurveySummary[]`, newest first (`updated_at`). `q` searches the title (case-insensitive).
Closes the company's expired active surveys first.

### POST /company/surveys → 201 `SurveyDetail`
Creates a draft. Body (only `title` required):
```json
{
  "title": "Coffee habits", "description": "…", "category_id": 2,
  "reward_per_response": 20, "target_responses": 100, "estimated_minutes": 5,
  "ends_at": "2027-01-12T10:00:00Z", "draft_step": 2,
  "questions": [
    { "type": "single", "text": "How often?", "is_required": true, "options": [ { "text": "Daily" }, { "text": "Weekly" } ] }
  ]
}
```
400 for an unknown `category_id`, negative reward, target < 1, estimated_minutes < 1, empty title.
Options are ignored for `rating` and `text` questions.

### GET /company/surveys/{id} → `SurveyDetail`

### PUT /company/surveys/{id} → `SurveyDetail`
Same body as POST. Replaces every field and the whole question list. **409** unless the survey is a draft.

### DELETE /company/surveys/{id} → `{ "message": "…" }`
Drafts: always. Active/closed: only if the survey has no responses at all (any status), otherwise **409**.

### POST /company/surveys/{id}/publish → `SurveyDetail`
Draft only (409 otherwise). Checks (400 with a readable message if one fails): title, a category, at least one
question, every question has text, single/multiple questions have ≥ 2 non-empty options,
reward set and ≥ 0, target set and ≥ 1, ends_at in the future. Missing `ends_at` defaults to
30 days from now, missing `estimated_minutes` to 5. Sets `status=active`, `published_at`, a
unique `share_slug`, and clears `draft_step`.

### POST /company/surveys/{id}/close → `SurveyDetail`
Active only (409 otherwise). Sets `status=closed`, `closed_at`.

### POST /company/surveys/{id}/duplicate → 201 `SurveyDetail`
Copies any survey (fields + questions + options) as a new draft titled `"<title> (Copy)"`.

### GET /company/surveys/{id}/share-link
```json
{ "slug": "k3J9x2ab", "url": "https://bloomsurvey.app/s/k3J9x2ab" }
```
409 for drafts (no link until published).
