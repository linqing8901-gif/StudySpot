// Seed script: drops the studySpot database and fills it with demo data.
// Run with:  npm run seed
//
// NOTE FOR THE TEAM: the three Williams Library entries were verified on site
// (Dec 2026, see Site Verification/). The remaining spaces are a starting list
// written from general knowledge of the Stevens campus. Facility values that were
// not verified are filled with plausible guesses so the demo does not show
// "Unverified" everywhere; correct them from the verification sheet when known.

import {dbConnection, closeConnection} from '../config/mongoConnection.js';
import {userData, spotData, reviewData, commentData} from '../data/index.js';
import {crowdCheckIns} from '../config/mongoCollections.js';
import {ObjectId} from 'mongodb';
import {CROWD_WINDOW_MS} from '../helpers.js';

const db = await dbConnection();
await db.dropDatabase();
console.log('Database dropped. Seeding...');

// ---------- users ----------
const PASSWORD = 'StudySpot1!'; // every seeded account uses this password
const admin = await userData.createUser('Study', 'Admin', 'ssadmin', 'admin@studyspot.local', PASSWORD, 'admin');
const lin = await userData.createUser('Lin', 'Qing', 'linqing', 'lqing@stevens.edu', PASSWORD);
const sam = await userData.createUser('Samantha', 'Cardo', 'samcardo', 'scardo@stevens.edu', PASSWORD);
const yifei = await userData.createUser('Yifei', 'Du', 'yifeidu', 'ydu@stevens.edu', PASSWORD);
const alyssa = await userData.createUser('Alyssa', 'Jones', 'alyssaj', 'ajones@stevens.edu', PASSWORD);
const james = await userData.createUser('James', 'Schorle', 'jschorle', 'jschorle@stevens.edu', PASSWORD);
const students = [lin, sam, yifei, alyssa, james];
console.log('Users created. All seeded accounts use the password:', PASSWORD);

// ---------- study spaces (TO BE VERIFIED BY THE TEAM) ----------
const spotSeeds = [
  {
    name: 'Williams Library Main Floor',
    building: 'Samuel C. Williams Library',
    roomOrArea: 'Main floor (entrance level)',
    description: 'Open seating near the circulation desk and computer stations, about 80 seats. Low conversation is tolerated, so it suits light group work or breaks between classes. Outlets at most tables. Finals-week hours (Dec 2026): Mon-Thu 8am-2am, Fri 8am-10pm, Sat 10am-10pm, Sun 12pm-2am; check library.stevens.edu for current hours.',
    studyTypes: ['individual', 'group'],
    noiseLevel: 'moderate',
    outletAvailability: 'many',
    wifi: 'true',
    wheelchairAccessible: 'true',
    whiteboard: 'false'
  },
  {
    name: 'Williams Library Second Floor',
    building: 'Samuel C. Williams Library',
    roomOrArea: 'Second floor',
    description: 'Mixed tables and carrels, about 40 seats. Quieter than the main floor but low conversation is allowed. Outlets only along the walls. Finals-week hours (Dec 2026): Mon-Thu 8am-2am, Fri 8am-10pm, Sat 10am-10pm, Sun 12pm-2am; check library.stevens.edu for current hours.',
    studyTypes: ['individual', 'group'],
    noiseLevel: 'moderate',
    outletAvailability: 'limited',
    wifi: 'true',
    wheelchairAccessible: 'true',
    whiteboard: 'false'
  },
  {
    name: 'Williams Library Third Floor',
    building: 'Samuel C. Williams Library',
    roomOrArea: 'Third floor (silent study)',
    description: 'Silent study floor for individual work, about 40 seats. Carrels and tables; conversation is not allowed. Outlets only along the walls. Best for focused, distraction-free sessions. Finals-week hours (Dec 2026): Mon-Thu 8am-2am, Fri 8am-10pm, Sat 10am-10pm, Sun 12pm-2am; check library.stevens.edu for current hours.',
    studyTypes: ['individual'],
    noiseLevel: 'quiet',
    outletAvailability: 'limited',
    wifi: 'true',
    wheelchairAccessible: 'true',
    whiteboard: 'false'
  },
  {
    name: 'Library Group Study Rooms',
    building: 'Samuel C. Williams Library',
    roomOrArea: 'Reservable group study rooms',
    description: 'Enclosed rooms for project meetings and presentation practice. Reserve ahead through the library system; walk-ins depend on availability.',
    studyTypes: ['group'],
    noiseLevel: 'moderate',
    outletAvailability: 'many',
    wifi: 'true',
    wheelchairAccessible: 'true',
    whiteboard: 'true'
  },
  {
    name: 'Gateway South Atrium',
    building: 'Gateway Academic Center',
    roomOrArea: 'South building atrium',
    description: 'Bright, open atrium with tables and soft seating. Busy between classes but good for group meetings and quick work sessions.',
    studyTypes: ['group', 'individual'],
    noiseLevel: 'lively',
    outletAvailability: 'limited',
    wifi: 'true',
    wheelchairAccessible: 'true',
    whiteboard: 'false'
  },
  {
    name: 'Gateway North Upper Floor Lounge',
    building: 'Gateway Academic Center',
    roomOrArea: 'North building, upper floor lounge',
    description: 'Quieter lounge seating away from the main entrance. Good for reading or laptop work between lectures.',
    studyTypes: ['individual'],
    noiseLevel: 'moderate',
    outletAvailability: 'limited',
    wifi: 'true',
    wheelchairAccessible: 'true',
    whiteboard: 'true'
  },
  {
    name: 'Babbio Center Lobby',
    building: 'Lawrence T. Babbio Jr. Center',
    roomOrArea: 'Ground floor lobby',
    description: 'Lobby seating with a view of the river. Popular with business students; conversations are common so it fits casual group work.',
    studyTypes: ['group', 'individual'],
    noiseLevel: 'lively',
    outletAvailability: 'limited',
    wifi: 'true',
    wheelchairAccessible: 'true',
    whiteboard: 'false'
  },
  {
    name: 'Babbio Center Upper Floor Study Area',
    building: 'Lawrence T. Babbio Jr. Center',
    roomOrArea: 'Upper floor open study area',
    description: 'Tables and chairs on an upper floor with fewer passers-by than the lobby. Reasonably quiet outside class change times.',
    studyTypes: ['individual', 'group'],
    noiseLevel: 'moderate',
    outletAvailability: 'many',
    wifi: 'true',
    wheelchairAccessible: 'true',
    whiteboard: 'true'
  },
  {
    name: 'Burchard Building Lounge',
    building: 'Burchard Building',
    roomOrArea: 'Student lounge',
    description: 'Engineering student lounge with tables and some soft seating. Convenient between labs; noise rises when classes let out.',
    studyTypes: ['group', 'individual'],
    noiseLevel: 'moderate',
    outletAvailability: 'limited',
    wifi: 'true',
    wheelchairAccessible: 'true',
    whiteboard: 'true'
  },
  {
    name: 'University Center Complex Study Commons',
    building: 'University Center Complex',
    roomOrArea: 'Study commons',
    description: 'Large modern commons area with mixed seating. Lively most of the day; best for group work or when you do not need silence.',
    studyTypes: ['group', 'individual'],
    noiseLevel: 'lively',
    outletAvailability: 'many',
    wifi: 'true',
    wheelchairAccessible: 'true',
    whiteboard: 'true'
  },
  {
    name: 'Howe Center Lobby Seating',
    building: 'Wesley J. Howe Center',
    roomOrArea: 'Lobby seating area',
    description: 'Seating near the main entrance of the Howe Center. Convenient but frequently busy; fine for short individual tasks.',
    studyTypes: ['individual'],
    noiseLevel: 'lively',
    outletAvailability: 'none',
    wifi: 'true',
    wheelchairAccessible: 'true',
    whiteboard: 'false'
  },
  {
    name: 'Kidde Building Hallway Tables',
    building: 'Charles V. Schaefer Jr. Kidde Building',
    roomOrArea: 'Hallway tables',
    description: 'Tables along the hallways used by engineering students between classes. Quiet during lecture periods, busier at changeover.',
    studyTypes: ['individual', 'group'],
    noiseLevel: 'moderate',
    outletAvailability: 'limited',
    wifi: 'true',
    wheelchairAccessible: 'true',
    whiteboard: 'false'
  },
  {
    name: 'Pierce Dining Hall Off-Peak',
    building: 'Pierce Dining Hall',
    roomOrArea: 'Dining area (outside meal times)',
    description: 'Plenty of tables when meals are not being served. Noisy around lunch and dinner but roomy for group work mid-afternoon.',
    studyTypes: ['group'],
    noiseLevel: 'lively',
    outletAvailability: 'limited',
    wifi: 'true',
    wheelchairAccessible: 'true',
    whiteboard: 'false'
  },
  {
    name: 'Edwin A. Stevens Hall Classroom Corridor',
    building: 'Edwin A. Stevens Hall',
    roomOrArea: 'Classroom corridor benches',
    description: 'Benches outside classrooms in the historic EAS building. Quiet while classes are in session; no tables, so laptop-on-lap work only.',
    studyTypes: ['individual'],
    noiseLevel: 'quiet',
    outletAvailability: 'none',
    wifi: 'true',
    wheelchairAccessible: 'false',
    whiteboard: 'false'
  }
];

const spots = [];
for (let i = 0; i < spotSeeds.length; i++) {
  const owner = i === 0 ? lin : i % 3 === 0 ? admin : students[i % students.length];
  const spot = await spotData.createSpot(owner._id, spotSeeds[i]);
  spots.push(spot);
}
console.log(`${spots.length} study spaces created.`);

// ---------- reviews (fictional sample data) ----------
const sampleReviews = [
  ['Perfect when I need total silence. Outlets are only along the walls, so get there early.', 5, 4, 3, 5],
  ['Good seating but it fills up fast in the afternoon.', 4, 3, 4, 4],
  ['A little loud for me, but great for meeting my project group.', 2, 4, 3, 3],
  ['Comfortable chairs and lots of outlets. Recommended.', 3, 5, 5, 4],
  ['Nice view, but people talk constantly. Bring headphones.', 2, 3, 2, 3],
  ['Quiet during classes, gets busy at the hour mark.', 4, 3, 2, 4],
  ['Hard to find a seat after 2pm.', 3, 2, 3, 3],
  ['Decent place for a quick study session between lectures.', 3, 3, 3, 3]
];
let reviewCount = 0;
for (let i = 0; i < spots.length; i++) {
  const reviewers = students.filter((u, idx) => (i + idx) % 2 === 0); // 2-3 reviewers per spot
  for (let j = 0; j < reviewers.length; j++) {
    const r = sampleReviews[(i + j) % sampleReviews.length];
    try {
      await reviewData.createReview(spots[i]._id, reviewers[j]._id, r[0], {
        quietness: r[1], seating: r[2], outlets: r[3], overall: r[4]
      });
      reviewCount++;
    } catch (e) {
      // one review per user per spot; ignore duplicates
    }
  }
}
console.log(`${reviewCount} reviews created.`);

// ---------- comments and replies ----------
const q1 = await commentData.createComment(spots[2]._id, sam._id, 'Is group work allowed on this floor?');
await commentData.createComment(spots[2]._id, lin._id, 'No, the third floor is silent study only. Try the group rooms or the main floor.', q1._id);
const q2 = await commentData.createComment(spots[3]._id, james._id, 'Does anyone know if the atrium is open on weekends?');
await commentData.createComment(spots[3]._id, alyssa._id, 'It was open last Saturday morning, but it closed earlier than on weekdays.', q2._id);
const q3 = await commentData.createComment(spots[8]._id, yifei._id, 'Are the outlets on the tables working? Half of them seemed dead last week.');
await commentData.createComment(spots[8]._id, james._id, 'The ones by the windows work; the middle row is hit or miss.', q3._id);
const deleted = await commentData.createComment(spots[1]._id, alyssa._id, 'Temporary message');
await commentData.createComment(spots[1]._id, sam._id, 'Replying so the thread is kept after deletion.', deleted._id);
await commentData.deleteComment(deleted._id, alyssa._id); // demonstrates "Comment deleted" with replies kept
console.log('Comments created.');

// ---------- crowd check-ins ----------
// Inserted directly so we can back-date them (the data function always uses "now").
const checkInCollection = await crowdCheckIns();
await checkInCollection.createIndex({spotId: 1, createdAt: -1});
await checkInCollection.createIndex({userId: 1});
const now = Date.now();
const docs = [];
const levelFor = (hour, spotIndex) => {
  // Fake but plausible pattern: busy early afternoon, quiet mornings/evenings
  const base = hour >= 12 && hour <= 16 ? 'busy' : hour >= 10 && hour <= 18 ? 'moderate' : 'low';
  if (spotIndex % 4 === 0 && base === 'busy') return 'moderate';
  return base;
};
for (let i = 0; i < spots.length; i++) {
  // 28 days of history, several reports per day
  for (let day = 1; day <= 27; day++) {
    for (const hour of [9, 11, 13, 15, 17, 20]) {
      if ((day + hour + i) % 3 === 0) continue; // leave gaps so some buckets are sparse
      const t = new Date(now - day * 86400000);
      t.setHours(hour, (day * 7) % 60, 0, 0);
      const user = students[(day + hour + i) % students.length];
      docs.push({
        spotId: new ObjectId(spots[i]._id),
        userId: new ObjectId(user._id),
        crowdLevel: levelFor(hour, i),
        createdAt: t,
        expiresAt: new Date(t.getTime() + CROWD_WINDOW_MS)
      });
    }
  }
  // a few still-current reports on some spots, and a recently expired one
  if (i % 2 === 0) {
    const t = new Date(now - 20 * 60000); // 20 minutes ago
    docs.push({
      spotId: new ObjectId(spots[i]._id),
      userId: new ObjectId(students[i % students.length]._id),
      crowdLevel: ['low', 'moderate', 'busy'][i % 3],
      createdAt: t,
      expiresAt: new Date(t.getTime() + CROWD_WINDOW_MS)
    });
  }
  const old = new Date(now - 3 * 3600000); // 3 hours ago -> expired
  docs.push({
    spotId: new ObjectId(spots[i]._id),
    userId: new ObjectId(students[(i + 1) % students.length]._id),
    crowdLevel: 'moderate',
    createdAt: old,
    expiresAt: new Date(old.getTime() + CROWD_WINDOW_MS)
  });
}
await checkInCollection.insertMany(docs);
console.log(`${docs.length} crowd check-ins created (including expired ones for trends).`);

// Favorites
await userData.addFavorite(lin._id, spots[0]._id);
await userData.addFavorite(lin._id, spots[2]._id);
await userData.addFavorite(sam._id, spots[3]._id);

console.log('Done seeding database.');
console.log('Log in as admin with  ssadmin / ' + PASSWORD + '  or as a student with  linqing / ' + PASSWORD);
await closeConnection();
