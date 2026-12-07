# StudySpot Team Plan

**Status (Dec 6):** a working prototype is in the repo. All ten core features and two extra features (reporting/moderation, temporary notices) run end to end, with a seed script and README. What remains is listed below. Nothing is assigned yet: claim a task by putting your name in the Owner column (or say so in the group chat), and we adjust together if two people want the same one.

Reminder from the course: the instructor reviews each person's commit history on GitHub. Every task below involves real code changes, so each of us has something of our own in the repository.

## Open tasks

| # | Task | What it involves | Main files | Owner |
| --- | --- | --- | --- | --- |
| 1 | **On-site verification + seed data** | Verify the 32 study spaces in the Google Sheet in person (floor, outlets, Wi-Fi, accessibility, whiteboard), remove ones that do not exist, add real ones that are missing. Then update `tasks/seed.js` to match, write realistic descriptions, and add a `location` field (building coordinates) to each space for the optional map. | `tasks/seed.js`, `data/spots.js`, `helpers.js` | (unclaimed) |
| 2 | **Crowd check-ins + trends** | Test the check-in flow (15-minute cooldown, 2-hour expiry) and the trends table. Improvements: auto-refresh the "right now" badge every minute via AJAX (`GET /api/spots/:id/status`), show a "last 24 hours" summary on the detail page, make the trends table readable on a phone. | `data/checkins.js`, `routes/api.js`, `public/js/spotDetail.js`, `views/spots/trends.handlebars` | (unclaimed) |
| 3 | **Comments, replies + notices** | Test posting, replying, editing and deleting (including deleting a comment that already has replies). Improvements: edit a comment in place with AJAX instead of a separate page, show "x replies" counts, let notices be posted via AJAX from the detail page, show expired notices greyed out for the author. | `data/comments.js`, `data/notices.js`, `routes/comments.js`, `routes/extras.js`, `public/js/spotDetail.js` | (unclaimed) |
| 4 | **Reviews** | Test create / edit / delete and the one-review-per-user rule. Improvements: rating distribution bars (how many 5s, 4s, ...) on the detail page, sort reviews by newest / highest / lowest, "helpful" count, review form submitted via AJAX with inline validation. | `data/reviews.js`, `routes/reviews.js`, `views/spots/detail.handlebars`, `public/js/main.js` | (unclaimed) |
| 5 | **Favorites, account page + compare** | Test with every combination (no ratings, no crowd reports, a favorited space that was deleted). Improvements: change-password form on the account page, favorite toggle from directory cards (not only the detail page), highlight the better value in each compare row, let compare accept 3 spaces. | `data/users.js`, `routes/account.js`, `routes/compare.js`, `views/account/*`, `views/compare.handlebars` | (unclaimed) |
| 6 | **Search + directory** | Test filters/sorting with edge cases (empty results, special characters). Improvements: filter by building (dropdown built from the data), "open now" filter if hours are added in task 1, show result count and active filters as removable chips, pagination or "load more" if the list grows past ~20. | `data/spots.js`, `routes/spots.js`, `views/spots/directory.handlebars` | (unclaimed) |
| 7 | **CSS, accessibility, HTML validation** | Make every page consistent (forms, tables, buttons), responsive layout for phones, check labels / contrast / keyboard navigation, run the main pages through validator.w3.org and fix what it reports, add a proper 404 page design. | `public/css/styles.css`, `views/**` | (unclaimed) |
| 8 | **Admin moderation** | Test reporting a space / review / comment and resolving it as admin. Improvements: admin can see all notices and remove any, report counts in the nav badge, a simple admin dashboard (number of spaces, reviews, open reports). | `data/reports.js`, `routes/extras.js`, `views/admin/*` | (unclaimed) |
| 9 | **Demo video + final README** | Write the demo script (which account, which order, every core feature shown), record the walkthrough, finalize README (run steps, accounts, who built what). | `README.md`, `docs/` | (unclaimed) |
| 10 | **Optional: campus map** | Only if the instructor approves Leaflet. A map page with a marker per space (needs coordinates from task 1) and a "View on map" link on each detail page. | new `routes/map.js`, `views/map.handlebars`, `public/js/map.js` | (unclaimed) |

Tasks 1–8 each touch their own files, so they can run in parallel without stepping on each other.

## How to work on the repository

1. `git pull origin main` before you start.
2. Suggested: work on a branch per task (`git checkout -b feature/short-name`) and open a pull request so we do not overwrite each other's work. Anyone can review.
3. Commit small and often with clear messages (`Add rating distribution bars to detail page`), under your own GitHub account.
4. Run `npm run seed` and `npm start` to test locally before pushing.
5. Do not add frameworks (React, Vue, etc.). Course stack only: Node, Express, Handlebars, MongoDB driver, jQuery for AJAX, `xss` package.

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

## Submission reminders

- Repository: https://github.com/linqing8901-gif/StudySpot
- README must list how to run (`npm install`, `npm run seed`, `npm start`) and the seeded accounts
- Final walkthrough video: landscape screen recording, within the time limit, every core feature demonstrated
- Check the final project PDF's submission list once more before submitting
