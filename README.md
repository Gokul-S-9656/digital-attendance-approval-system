# Digital Attendance & Approval System - CHRIST (Deemed to be University), Bengaluru

## Problem
Medical-leave (Blue Form) and co-curricular / extra-curricular (Yellow Form) attendance claims are done on paper:
slow, easy to lose, no visibility for the student, and no record of who approved what. This prototype replaces both
with a digital, role-based approval workflow, with AI help for drafting letters and summarising applications.

## Features
- **Permission letter** (Blue or Yellow): student describes the situation in plain words, Claude **Sonnet** drafts a formal letter
  (told never to invent dates, medical details or reasons), student edits, then submits: Student -> Dr Stephen R -> Dr Vinay K. (HOD).
  The HOD's approval unlocks **only the matching** form.
- **Blue Form (Medical Leave)**: dynamic subject/teacher/period table, total days auto-calculated. Subject teachers approve
  only their own rows, then Class Teacher, HOD, Coordinator.
- **Yellow Form (Co-curricular / Extra-curricular)**: unlimited searchable participants under ONE application ID, M1/M2/P1-P6 period grid.
  Faculty In-charge and Class Teacher (both Dr Stephen R) are two separate stages, then HOD, Coordinator.
  Only the initiating student can edit/submit; participants can view, track and get notifications.
- **Rules enforced in the API**: no skipping stages, only the assigned reviewer can act, rejection needs a reason and returns the
  application one stage back (first stage -> back to the student), resubmissions never overwrite history.
- **Deadlines**: Blue = 10 days after the resumption date, Yellow = 7 days after the end date (both from the `settings` table).
  Warning when <= 3 days left, submission blocked afterwards unless the Coordinator grants an exception (recorded: who + when).
- **AI summary** (Claude **Haiku**) generated when an application reaches the HOD, from stored data only, listing missing fields.
  Visible only to the HOD and Coordinator (enforced in the API). Retry button; the app works fully if the AI fails.
- **Notifications**: bell with unread count, list page, links to the application. Triggered on submit, every approve/reject,
  stage change, return, final approval, and deadline-approaching (computed on student dashboard load; no cron).
- **Final approval** by the Coordinator marks the application *Completed* with the badge **"Attendance claimed"**
  (it does not claim the university's official system was updated).
- Stage timeline, "View Approval History" (reviewer, role, decision, time, reason, resubmission rounds), Coordinator overview.

## Stack
Node.js + Express | SQLite via `better-sqlite3` (single file `data.db`) | React + Vite + Tailwind CSS (v4) |
`@anthropic-ai/sdk` (backend only) | bcrypt (`bcryptjs`) + JWT in an httpOnly cookie.

## Setup
```bash
npm install
cp .env.example .env      # Windows: copy .env.example .env   -> then put your ANTHROPIC_API_KEY in .env
npm run dev               # API on :3001, web on http://localhost:5173 (Vite proxies /api to the API)
```
`data.db` is created and seeded automatically on first run. Delete it to reset the demo data.
Extras: `npm run smoke` runs the end-to-end API test on a throwaway database (`smoke.db`).
`npm run build` builds the UI, after which `npm start` serves everything from port 3001.

### Environment variables (`.env`)
| Name | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | Anthropic key. Backend only, never sent to the browser. Without it, AI features show a clear error and everything else still works. |
| `MODEL_SONNET` | Model for permission-letter generation |
| `MODEL_HAIKU` | Model for summaries |
| `PORT` | API port (default 3001) |
| `JWT_SECRET` | Secret for signing the session cookie (set a long random string) |

## Demo logins (password = username; change it on the Profile page)
| Username | Name | Role |
|---|---|---|
| 2548403 / 2548411 / 2548429 | Alex Mathew Shaji / Gokul S / Teena Tom | Students |
| stephen.r | Dr Stephen R | Faculty In-charge + Class Teacher |
| vinay.k | Dr Vinay K. | HOD |
| dayana.david | Dayana David | Coordinator / Admin |
| demo.teacher1, demo.teacher2 | Demo Subject Teacher 1 / 2 | **DEMO** subject teachers (for the Blue Form step) |

The database starts clean (no pre-made applications), so the demo runs through the real flow.

### Suggested 5-minute demo
1. Log in as `2548403`, New letter (Blue) -> describe the situation -> Generate -> edit -> Submit.
2. `stephen.r` approves; `vinay.k` approves (see the AI summary panel). Student clicks **Start Blue Form**.
3. Fill the form (pick `demo.teacher1` / `demo.teacher2` for rows) -> Submit. Each demo teacher approves; then `stephen.r`, `vinay.k`, `dayana.david`.
4. Student sees **Completed - Attendance claimed**. Try a rejection with a reason at any stage and check History.


## Workflow diagrams
```
PERMISSION LETTER (no deadline)
 Student --submit--> Dr Stephen R --approve--> Dr Vinay K. (HOD) --approve--> APPROVED (unlocks matching form only)
                         | reject (reason)          | reject (reason)
                         v                           v
              Student (closed; write a fresh letter)  back to Dr Stephen R

BLUE FORM (locked until Blue letter approved; submit within 10 days after resumption date)
 Student -> Subject Teachers (each approves own rows) -> Dr Stephen R (Class Teacher, after ALL rows approved)
         -> Dr Vinay K. (HOD) -> Dayana David (Coordinator, final) -> COMPLETED "Attendance claimed"
 Rejection at any stage -> previous stage (first stage -> student, who edits and resubmits)

YELLOW FORM (locked until Yellow letter approved; submit within 7 days after end date)
 Student -> Dr Stephen R (Faculty In-charge) -> Dr Stephen R (Class Teacher) -> Dr Vinay K. (HOD)
         -> Dayana David (Coordinator, final) -> COMPLETED "Attendance claimed"
```
Workflows are defined once in `server/workflows.js` (ordered stage lists) and run by the generic engine in `server/engine.js`.

## Security notes
- **Access control lives in the API layer**: `requireAuth` loads the user from the DB on every request; role checks via
  `requireRole`; ownership checks (`canView`, `ownedEditable`); the engine checks the assigned reviewer for the current stage.
  The UI only hides buttons and is never the enforcement point. Applications a user may not see return 404.
- Passwords are bcrypt-hashed; the session is a JWT in an `httpOnly`, `sameSite=lax` cookie. The Anthropic key is read only by the backend.
- `approval_history` is append-only, enforced with SQLite triggers (UPDATE/DELETE abort) and verified in the smoke test.
- AI summaries are only included in API responses for the HOD and Coordinator.
- **Production upgrade**: move to Postgres with row-level security (RLS) so the database itself enforces these rules, add
  CSRF tokens, rate limiting, HTTPS-only cookies, a secret manager, SSO, and remove the "password = username" seeds.

## Assumptions / simplest-reasonable choices
- Blue Form total days = resumption date minus absence date (absent on the 1st, resume on the 4th = 3 days).
- Deadline-near warning threshold = 3 days. Exceptions are stored in `settings` (`deadline_exception:<CODE>`) and logged in `approval_history`.
- A rejected permission letter is closed and the student writes a new one (new PL code). A rejected form returns to the student to edit and resubmit.
- Blue subject-teacher stage: if any teacher rejects their rows, the whole form returns to the student; on resubmission every row is re-approved.
- Yellow participants are the seeded students (searchable by name or register number).
- All faculty (including Dr Stephen R) appear in the subject-teacher dropdown; the two demo teachers are labelled "(demo)".
- Notifications poll every 15 s (no websockets). The "deadline approaching" notification is created when the student opens the dashboard.
- Behind a corporate TLS proxy, `npm install` may need `NODE_USE_SYSTEM_CA=1`.

## How I used AI
- **In the product**: Claude Sonnet drafts the permission letter and Claude Haiku writes the HOD/Coordinator summary. Both receive only the
  stored/typed facts and are told never to invent anything. Failures are non-fatal (error message + retry; typing the letter manually still works).
- **Building it**: this prototype was generated with an AI coding agent (Cline) working from a written spec in phases. The design decisions
  (config-driven engine, append-only history, backend-enforced permissions) came from the spec, and behaviour was verified with an
  end-to-end smoke script (`npm run smoke`) rather than by trusting the generated code.
- AI output is advisory: the letter is editable before submission and the summary always sits beside the original application.
- **Fallbacks**: if the Claude API is unavailable (no key, quota reached, network error) the letter step uses a fixed template that only re-uses the student's own words, and the HOD/Coordinator summary is built by a rule-based formatter from stored data. Both are labelled in the UI so nobody mistakes them for AI output (`server/fallback.js`).
- **Not verified**: live Anthropic calls. The workspace API usage limit was reached during the build, so only the fallback path was exercised.
