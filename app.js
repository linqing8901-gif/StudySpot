import express from 'express';
import {engine} from 'express-handlebars';
import session from 'express-session';
import configRoutes from './routes/index.js';
import {requestLogger, exposeUserToViews, exposeOpenReportCount} from './middleware.js';
import {formatDateTime, formatDate, capitalize} from './helpers.js';

const app = express();

// Handlebars helpers used inside the views
const hbs = engine({
  defaultLayout: 'main',
  helpers: {
    eq: (a, b) => a === b,
    ne: (a, b) => a !== b,
    gt: (a, b) => a > b,
    or: (a, b) => a || b,
    and: (a, b) => a && b,
    not: (a) => !a,
    includes: (arr, val) => Array.isArray(arr) && arr.includes(val),
    capitalize,
    formatDateTime,
    formatDate,
    // true / false / null -> Yes / No / Unverified
    yesNo: (v) => (v === true ? 'Yes' : v === false ? 'No' : 'Unverified'),
    // value or "No ratings yet"
    ratingOrNone: (v) => (v === null || v === undefined ? 'No ratings yet' : v.toFixed(1)),
    // for pre-populating <select> and <input type="checkbox">
    selected: (a, b) => (a === b ? 'selected' : ''),
    checked: (cond) => (cond ? 'checked' : ''),
    json: (obj) => JSON.stringify(obj),
    // 1..n for star display
    times: (n, block) => {
      let out = '';
      for (let i = 1; i <= n; i++) out += block.fn(i);
      return out;
    }
  }
});

app.engine('handlebars', hbs);
app.set('view engine', 'handlebars');
app.set('views', './views');

app.use('/public', express.static('public'));
app.use(express.json());
app.use(express.urlencoded({extended: true}));

app.use(
  session({
    name: 'StudySpotAuth',
    secret: 'StudySpot CS546 session secret - change me',
    resave: false,
    saveUninitialized: false,
    cookie: {maxAge: 1000 * 60 * 60 * 24} // 1 day
  })
);

app.use(requestLogger);
app.use(exposeUserToViews);
app.use(exposeOpenReportCount);

configRoutes(app);

app.listen(3000, () => {
  console.log("We've now got a server!");
  console.log('Your routes will be running on http://localhost:3000');
});
