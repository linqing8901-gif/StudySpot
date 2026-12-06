# StudySpot Team Plan

Prototype status: all ten core features and two extra features (reporting/moderation, temporary notices) are implemented and runnable. The work below is what remains, split so that each task is self-contained and produces its own commits.

## Remaining tasks and owners

| Owner | Task | Files | Deadline |
| --- | --- | --- | --- |
| Lin | Project skeleton, auth, study spaces, seed script, code review of pull requests | (done) | - |
| James | Verify the seeded study spaces in person: building, floor/room, study type, outlets, Wi-Fi, accessibility, whiteboard. Update `tasks/seed.js`. Add any missing popular spaces (target 15-20). | `tasks/seed.js` | TBD |
| James | Manually test crowd check-ins and the trends page; fix any display issues. | `data/checkins.js`, `views/spots/trends.handlebars` | TBD |
| Sam | Test favorites and the account page end to end; polish `views/account/*`. Test the compare page with every combination (no ratings, no crowd report). | `routes/account.js`, `routes/compare.js`, `views/account/*`, `views/compare.handlebars` | TBD |
| Yifei | Test comments and replies (post, reply, edit, delete with replies, admin delete). Test temporary notices (create, expiry, remove). | `data/comments.js`, `data/notices.js`, `views/spots/detail.handlebars` | TBD |
| Alyssa | CSS and consistency pass on every page, accessibility check (labels, contrast, keyboard navigation), HTML validation. Record the final walkthrough video. | `public/css/styles.css`, `views/**` | TBD |
| Anyone | Extra feature 3 (campus map) only if everything above is finished. | new | optional |

## How to work on the repository

1. `git pull` before you start.
2. Create a branch per task: `git checkout -b feature/short-name`.
3. Commit small and often with clear messages (`Add seating info for Babbio lobby`).
4. Push and open a pull request on GitHub; one other teammate reviews before merging into `main`.
5. Run `npm run seed` and `npm start` to test locally before opening the PR.

## Testing checklist (from the database proposal)

| Check | Expected result | Status |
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

## Submission reminders

- Repository URL in the final submission: https://github.com/linqing8901-gif/StudySpot
- README must list how to run (`npm install`, `npm run seed`, `npm start`) and the seeded accounts
- Final walkthrough video: landscape, screen recording, within the time limit
- Every core feature from the proposal must be demonstrated in the video
