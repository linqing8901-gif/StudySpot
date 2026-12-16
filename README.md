# StudySpot

A Stevens campus study space finder for CS 546 (Web Programming I).

Team: Samantha Cardo, Yifei Du, Alyssa Jones, Lin Qing, James Schorle

StudySpot helps Stevens students find a place to study based on how they plan to work. It combines a directory of campus study spaces with reviews, multi-criteria ratings, questions and comments, favorites, time-limited crowd reports, side-by-side comparison, and community crowd trends.

## Tech stack (course stack only)

Node.js, Express, express-handlebars, express-session, MongoDB (native driver), bcrypt, jQuery (client-side AJAX), and the `xss` package.

## Running the project

Requirements: Node.js 18+ and a MongoDB server running locally on `mongodb://localhost:27017` (no login needed). The connection settings are in `config/settings.js`.

1. Make sure MongoDB is running. For example, on macOS with Homebrew: `brew services start mongodb-community`. On Windows, MongoDB normally runs as a service after installation.
2. From the project folder (the one that contains `package.json`):

```bash
npm install      # installs dependencies (node_modules is not included in the zip)
npm run seed     # seed script: drops and re-creates the "studySpot" database with demo data
npm start        # starts the server at http://localhost:3000
```

3. Open http://localhost:3000 in a browser and log in with one of the accounts below.

The seed script is `tasks/seed.js`. Run it again at any time to reset the database to the demo data.

If `npm run seed` fails with `ECONNREFUSED`, MongoDB is not running (see step 1).

Seeded accounts (all use the password `StudySpot1!`):

| Username | Role |
| --- | --- |
| `ssadmin` | Administrator (dashboard at `/admin`, moderation queue at `/admin/reports`, notice management at `/admin/notices`) |
| `linqing`, `samcardo`, `yifeidu`, `alyssaj`, `jschorle` | Students |

The seed creates 14 Stevens study spaces (checked against on-site visits), 35 reviews, comments with replies, and about 1,500 crowd check-ins spread over the last 28 days so the crowd trends page has data. You can also register a new account at `/register`.

## Project structure

```
app.js                  Express setup, Handlebars helpers, session
helpers.js              Validation helpers, enums, error classes, date helpers
middleware.js           requestLogger, requireAuthentication, requireAdmin, ...
config/                 MongoDB connection and collection accessors
data/                   One module per collection (users, spots, reviews, comments, checkins, notices, reports)
routes/                 One router per feature (auth, spots, reviews, comments, account, compare, api, extras)
views/                  Handlebars pages, layout and partials
public/css, public/js   Styles and client-side JavaScript (jQuery AJAX + validation)
tasks/seed.js           Seed script
docs/                   Proposals, instructor feedback, team plan
```

## Features and where they live

| # | Core feature | Data | Routes | Views |
| --- | --- | --- | --- | --- |
| 1 | Home page & directory | `data/spots.js` | `routes/index.js`, `routes/spots.js` | `home`, `spots/directory` |
| 2 | Search, filters (incl. building), removable filter chips, sorting, pagination | `spots.searchSpots` | `GET /spots` | `spots/directory` |
| 3 | Study space details | `spots.getSpotDetails` | `GET /spots/:id` | `spots/detail` |
| 4 | Reviews & multi-criteria ratings (rating distribution, sorting, helpful votes) | `data/reviews.js` | `routes/reviews.js` | `spots/detail`, `reviews/edit` |
| 5 | Submit & manage spaces (duplicate warning) | `spots.createSpot/updateSpot/deleteSpot/findDuplicate` | `routes/spots.js`, `GET /api/spots/check-duplicate` | `spots/form` |
| 6 | Favorites & account page (incl. change password) | `users.addFavorite/removeFavorite` | `routes/account.js`, `POST /api/favorites/:spotId` | `account/*` |
| 7 | Time-limited crowd check-ins | `data/checkins.js` | `POST /api/spots/:id/checkins` | `spots/detail` |
| 8 | Comments & questions (one reply level, soft delete) | `data/comments.js` | `routes/comments.js` | `spots/detail`, `comments/edit` |
| 9 | Study space comparison (up to 3, best values highlighted) | `spots.getSpotsByIds` | `routes/compare.js` | `compare` |
| 10 | Crowd trends (28 days, weekday x hour) | `checkins.getTrends` | `GET /spots/:id/trends` | `spots/trends` |

| Extra feature | Where |
| --- | --- |
| Content reporting & moderation, admin dashboard | `data/reports.js`, `data/admin.js`, `/report`, `/admin`, `/admin/reports` |
| Temporary notices (admins can manage all notices) | `data/notices.js`, `/spots/:id/notices/new`, `/admin/notices` |
| Interactive campus map | Not implemented (planned if time allows) |

## Course requirements checklist

- User login system: `routes/auth.js`, bcrypt hashing, express-session
- AJAX form submissions with error checking (jQuery `$.ajax`, `public/js/*.js`): crowd check-ins and live status refresh, comments/replies and inline comment editing, notices, review posting and helpful votes, favorites, change password, live duplicate check
- Data code organized in modules: `data/`
- MongoDB with sub-documents: `studySpots.amenities`, `reviews.ratings`
- XSS defence: user text run through `xss` before storage, Handlebars escaping on output, client-side DOM built with `.text()`
- Client-side JavaScript: validation on every form plus AJAX
- All CRUD operations: create/read/update/delete on spaces, reviews, comments
- Error handling: every route catches errors; 400 / 403 / 404 / 500 pages
- Accessibility: semantic HTML, labels for every input, skip link, `aria-live` error regions, table captions and scopes

## Database

Database name: `studySpot`. Collections: `users`, `studySpots`, `reviews`, `comments`, `crowdCheckIns`, `notices`, `reports`.

Changes from the database proposal (allowed by the instructor):

- `users.role` added (`user` | `admin`) so administrators can moderate content and manage seeded listings
- `studySpots.duplicateKey` added: normalized `building|roomOrArea` used for the duplicate warning
- `notices` and `reports` collections added for the two extra features

Indexes: unique `users.username`, unique `users.email`, unique compound `reviews.spotId + userId`, plus the query indexes listed in `docs/StudySpot_Application_Rules_and_Indexes.md`. There is no TTL index on `crowdCheckIns`: expiry is a display rule, not a deletion rule.
