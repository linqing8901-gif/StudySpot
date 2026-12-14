# StudySpot Team Plan

**Status (Dec 14):** prototype in the repo; tasks 3 and 6 merged, 2 and 4 on branches, 1, 5, 7, 8 pending. Originally (Dec 6): a working prototype is in the repo. All ten core features and two extra features (reporting/moderation, temporary notices) run end to end, with a seed script and README. What remains is below.

**Deadline: Wednesday, December 16** (code zip, walkthrough video, individual contribution review). Tasks 1–7 should be done by **Saturday, December 13** so the last two days are free for merging, testing and recording.

Reminder from Canvas ("Final Project Individual Contribution"): the instructor reviews every commit on GitHub and grades each person on the **substance** of their commits, not the count. README-only edits do not count. No code committed = 0 for that part and 0 for the code part. There is also a teammate feedback form at the end.

## Tasks (8 tasks, 4 people, 2 each)

Assignments as agreed in the group chat on Dec 13–14. **Tasks 7 and 8 cannot go to the same person** — they are the two with the least code, and everyone needs real code commits.

| # | Task | What it involves | Main files | Code | Owner |
| --- | --- | --- | --- | --- | --- |
| 1 | **Crowd check-ins + trends** | Test the check-in flow (15-minute cooldown, 2-hour expiry) and the trends table. Add: auto-refresh of the "right now" badge every minute via AJAX (`GET /api/spots/:id/status`), a "last 24 hours" summary on the detail page, a readable trends table on a phone. | `data/checkins.js`, `routes/api.js`, `public/js/spotDetail.js`, `views/spots/trends.handlebars` | medium | Alyssa |
| 2 | **Comments, replies + notices** | Test posting, replying, editing and deleting (including deleting a comment that already has replies). Add: edit a comment in place with AJAX instead of a separate page, "x replies" counts, post notices via AJAX from the detail page, show the author's expired notices greyed out. | `data/comments.js`, `data/notices.js`, `routes/comments.js`, `routes/extras.js`, `public/js/spotDetail.js` | medium-large | James |
| 3 | **Reviews** | Test create / edit / delete and the one-review-per-user rule. Add: rating distribution bars (how many 5s, 4s, …) on the detail page, sort reviews by newest / highest / lowest, "helpful" count, review form submitted via AJAX with inline validation. | `data/reviews.js`, `routes/reviews.js`, `views/spots/detail.handlebars`, `public/js/main.js` | medium | Yifei — merged 12/13 (PR #1) |
| 4 | **Favorites, account page + compare** | Test every combination (no ratings, no crowd reports, a favorited space that was deleted). Add: change-password form on the account page, favorite toggle on directory cards (not only the detail page), highlight the better value in each compare row, let compare accept 3 spaces. | `data/users.js`, `routes/account.js`, `routes/compare.js`, `views/account/*`, `views/compare.handlebars` | medium-large | Sam — in progress (branch feature/favorites-account-compare) |
| 5 | **Search + directory** | Test filters/sorting with edge cases (empty results, special characters). Add: filter by building (dropdown built from the data), active filters shown as removable chips, result count, pagination or "load more". | `data/spots.js`, `routes/spots.js`, `views/spots/directory.handlebars` | medium | Sam |
| 6 | **Admin moderation** | Test reporting a space / review / comment and resolving it as admin. Add: admin can list and remove any notice, open-report count badge in the nav, a simple admin dashboard (counts of spaces, reviews, open reports, newest submissions). | `data/reports.js`, `routes/extras.js`, `views/admin/*`, `middleware.js` | medium | Yifei — merged 12/13 (PR #2) |
| 7 | **CSS, accessibility, HTML validation** | Make every page consistent (forms, tables, buttons), responsive layout for phones, check labels / contrast / keyboard navigation, run the main pages through validator.w3.org and fix what it reports, design the 404 / error page. | `public/css/styles.css`, `views/**` | small (mostly CSS/HTML) | James |
| 8 | **Final walkthrough video** | Screen recording of the finished app showing every core feature and both extras, in landscape, with narration. Write the demo script first (which account, which order). Recorded **last** (Dec 14–15), once everything is merged. Also finalize README (run steps, accounts). | `README.md`, `docs/` | none | Alyssa — after all merges |

Tasks 1–6 each touch their own files, so they can run in parallel without stepping on each other. Task 7 touches shared views, so pull often.

## Shared, not a task

- **On-site verification of study spaces** — the Google Sheet is editable by everyone: https://docs.google.com/spreadsheets/d/15AL__CmZWxx8zMvxkpeoLx4TYqCzdDJVPv1Ffcf5KdI/edit . Whenever you pass a building, fill in a few rows. Roughly right is good enough; it is for the demo.
- **Bug fixes, keeping `tasks/seed.js` in sync with the sheet, the optional campus map (only if the instructor approves Leaflet), final wrap-up and submission** — Lin.

## How to work on the repository

1. `git pull origin main` before you start.
2. Suggested: work on a branch per task (`git checkout -b feature/short-name`) and open a pull request so we do not overwrite each other's work. Anyone can review.
3. Commit small and often with clear messages (`Add rating distribution bars to detail page`), under your own GitHub account.
4. Run `npm run seed` and `npm start` to test locally before pushing.
5. Course stack only: Node, Express, Handlebars, MongoDB driver, jQuery for AJAX, `xss` package. No React/Vue/etc.

## Testing checklist (from the database proposal)

| Check | Expected result | Done |
| --- | --- | --- |
| Favorites and ownership | Repeated favorites do not duplicate IDs; a student cannot edit another author's content | |
| Reviews | A second review by the same user on the same space is rejected (unique index); edits and deletion update the averages and count | |
| Comments and replies | A reply belongs to the same space as its parent; deleted text is hidden but replies stay connected | |
| Crowd expiration | A report stops counting as current at the 2-hour boundary and still appears in trends | |
| Derived views | Both comparison columns match the detail pages; empty ratings and sparse trends show explicit labels | |
| Space removal | Reviews, comments, check-ins, notices, reports and favorite references are removed with the listing | |
| Duplicate warning | Entering an existing building + room shows the warning (AJAX) and requires confirmation | |
| Security | Posting `<script>alert(1)</script>` in any text field is stored escaped and never executes | |
| Auth | Logged-out users are redirected from /spots/new, /account, /admin/reports; non-admins get 403 on /admin/reports | |

## Seeded accounts (password for all: `StudySpot1!`)

| Username | Role |
| --- | --- |
| `ssadmin` | admin |
| `linqing`, `samcardo`, `yifeidu`, `alyssaj`, `jschorle` | students |

## Submission (Dec 16, Canvas)

- **Final Project Result & Code**: one zip with README (how to run), the codebase and the seed script
- **Final Walkthrough Presentation**: YouTube link or video file
- **Individual Contribution**: not submitted; graded from GitHub commits (all branches) + teammate feedback form
