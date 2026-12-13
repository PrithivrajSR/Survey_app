# Rewards API (phase 5, agent: rewards)

All paths are under `/api/v1` and need `Authorization: Bearer <token>`.
Money is a JSON number (rupees), times are ISO 8601 UTC with a trailing `Z`.
Response statuses: `submitted`, `under_review`, `approved`, `rejected`, `flagged`
(`in_progress` responses are never listed here).

## Company (maker) — own company's surveys only; someone else's response is 404

### GET /company/responses?survey_id=&status=&q=
All filters optional. `q` matches the contributor's name or the survey title. Newest first.
```json
[
  {
    "id": 12,
    "survey_id": 3,
    "survey_title": "Customer Feedback Survey",
    "contributor_id": 8,
    "contributor_name": "User123",
    "status": "submitted",
    "started_at": "2026-11-20T15:30:00Z",
    "submitted_at": "2026-11-20T15:45:00Z",
    "reviewed_at": null,
    "review_feedback": null,
    "reward_amount": 20.0
  }
]
```

### GET /company/responses/{id}
Same fields as a list item, plus `answers` in question order (one entry per question,
including unanswered ones with `answer: ""`):
```json
{
  "...": "list fields",
  "answers": [
    { "question_id": 4, "position": 1, "type": "single", "question": "How satisfied are you?", "answer": "Very Satisfied" },
    { "question_id": 5, "position": 2, "type": "multiple", "question": "Which flavours?", "answer": "Dark, Vanilla" },
    { "question_id": 6, "position": 3, "type": "rating", "question": "Rate us", "answer": "4" },
    { "question_id": 7, "position": 4, "type": "text", "question": "Anything else?", "answer": "Great!" }
  ]
}
```

### POST /company/responses/{id}/approve  body (optional): `{ "feedback": "Thanks!" }`
Allowed from `submitted`, `under_review`, `flagged` (else 409). In one transaction: status
`approved`, `reviewed_at`, a `survey_reward` ledger row (reference `response`/id) for the survey's
`reward_per_response`, wallet balance updated, a `reward` notification. Paid at most once.
If approved count reaches `target_responses`, the survey becomes `closed`.
Returns the detail object (as GET /company/responses/{id}).

### POST /company/responses/{id}/reject  body: `{ "feedback": "Reason..." }` (required, non-empty)
### POST /company/responses/{id}/flag    body (optional): `{ "feedback": "..." }`
Allowed from `submitted`, `under_review`, `flagged`. An approved or rejected response gives 409.
Reject notifies the contributor. Both return the detail object.

### GET /company/responses/export.csv?survey_id=
`text/csv`. Columns: `Contributor, Survey, Submitted At, Status`, plus one column per question
(question text) when `survey_id` is given. Without `survey_id`: all of the company's responses.

## Contributor

### GET /my/responses?status=
All of my submitted responses (not `in_progress`), newest first. `status` is optional.
```json
[
  {
    "id": 12,
    "survey_id": 3,
    "survey_title": "Shopping Preferences 2026",
    "status": "approved",
    "submitted_at": "2026-12-01T10:00:00Z",
    "reviewed_at": "2026-12-02T09:00:00Z",
    "reward_amount": 20.0,
    "reward_status": "credited",
    "review_feedback": "Great detail, thanks!"
  }
]
```
`reward_status`: `credited` (approved), `not_eligible` (rejected), otherwise `pending`.

### GET /my/wallet?limit=
`limit` (optional) caps the number of transactions returned (newest first).
```json
{
  "balance": 1250.0,
  "total_earned": 1950.0,
  "surveys_rewarded": 3,
  "transactions": [
    {
      "id": 31,
      "type": "survey_reward",
      "amount": 20.0,
      "description": "Reward for Shopping Preferences 2026",
      "reference_type": "response",
      "reference_id": 12,
      "created_at": "2026-12-02T09:00:00Z"
    }
  ]
}
```
`total_earned` = sum of positive `survey_reward` and `bonus` rows. `surveys_rewarded` = number of
`survey_reward` rows. Debits (`withdrawal`, `voucher`) have negative `amount`.

### POST /my/wallet/withdraw  body: `{ "amount": 150, "upi_id": "jane@okhdfcbank" }`
Minimum ₹100, at most the balance, UPI must look like `name@bank`. 400 otherwise. 201:
```json
{ "id": 4, "amount": 150.0, "upi_id": "jane@okhdfcbank", "status": "requested", "created_at": "...", "balance": 1100.0 }
```

### GET /vouchers
Active vouchers: `[{ "id": 1, "name": "Amazon Gift Card", "cost": 500.0, "icon": "🛒" }]`

### POST /vouchers/{id}/redeem
400 if the balance is too low, 404 if missing or inactive. 201:
```json
{ "id": 9, "voucher_id": 1, "voucher_name": "Amazon Gift Card", "cost": 500.0, "code": "BLOOM-1A2B3C4D5E", "created_at": "...", "balance": 750.0 }
```
Voucher codes are placeholders (no real vouchers yet).
