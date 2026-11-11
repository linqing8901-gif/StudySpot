# StudySpot Application Rules and Indexes

Team reference accompanying the concise database proposal. The submission document is StudySpot_Database_Proposal.pdf. These notes retain implementation details and the core feature checklist for development planning.

## Schema scope

The five collections and their fields are unchanged by the editorial revision. Amenities and Ratings remain embedded subdocuments. The listing sample now uses the Samuel C. Williams Library third floor, which the official library guide identifies for silent individual study. Unknown facilities remain null or unknown.

Location source: https://library.stevens.edu/c.php?g=1262881&p=10078208

## Account and favorites rules

Usernames and email addresses are normalized before unique checks. Password hashes remain private and are excluded from public responses. The hash in the sample is illustrative and is not an account credential.

A favorite must reference an existing study space and may appear only once in the array. Adding a favorite already present leaves the list unchanged; removing one removes that reference. Favorites changes update updatedAt.

## Study space rules

Every listing must describe a Stevens campus study space. The initial directory will contain approximately 10 to 20 spaces checked against public campus location information and manual observation. Submitted building and room or area details will be checked for campus relevance.

Before creating or editing a listing, the application compares building plus roomOrArea after trimming, collapsing repeated whitespace, and ignoring letter case. A likely match produces a duplicate warning. An edit excludes its own listing from that check.

Only the contributor may edit or remove a listing under the core design. Basic information changes update studySpots.updatedAt. Posting a review, comment, or crowd report does not change the listing's Last updated label.

The noiseLevel field describes expected conditions. Review quietness scores capture student experiences and are calculated separately. A null amenity means unknown, while false means the feature was reported absent. An accessibility filter includes only spaces with wheelchairAccessible set to true; unknown values are shown as unverified.

## Space removal

Removing a space also removes its reviews, comments, and crowd check-ins and removes its ID from every user's favorites. The application handles this cleanup and does not report successful removal until dependent records and references have been handled. Expiration of a crowd report alone never removes a space or its history.

## Current crowd status

At the time of a request, a report is current only when createdAt is not in the future and expiresAt is later than the server's current time. For a space, the newest current report determines the displayed Low, Moderate, or Busy status. Equal creation times use _id as a stable tie breaker.

The page shows the report's submission time. If no report remains current, it displays No recent reports rather than implying that the space is empty. Historical entries are marked Expired when their two-hour window has ended.

## Retention and timestamps

The server assigns both dates and sets expiresAt exactly two hours after createdAt. Expiration is a display rule, not a deletion rule. The collection has no TTL index, because TTL indexes remove expired documents [3] and the Crowd Trends feature needs historical observations.

Each submitted report remains a dated observation. A later update to crowd conditions creates a new report rather than replacing the original timestamp. The author's account page can list these records through userId.

## Discussion and author relationships

## Comment and reply rules

Only registered users may post or reply. Each visible comment or reply shows its author and original submission time; edited content also shows its edit time. The display name is obtained from the referenced user, rather than copied into every comment.

The server verifies that parentCommentId exists, belongs to the same spotId, and identifies an active top-level comment. A comment cannot reference itself. A reply to another reply is attached to that thread's top-level comment, keeping the discussion at one reply level.

Authors may edit or delete only their own content. Deleting a comment or reply clears text and sets isDeleted to true. The page displays Comment deleted in its place, while existing replies remain connected. Deleted records cannot be edited or receive new replies. Deleting the entire space removes its complete discussion.

## Collection relationships

| Source field | Target | Relationship |
| --- | --- | --- |
| users.favoriteSpotIds | studySpots._id | A user may save many spaces; a space may be saved by many users. |
| studySpots.createdBy | users._id | One user may contribute many spaces. |
| reviews.spotId / userId | studySpots._id / users._id | A space and user may each have many reviews; their pair is unique. |
| comments.spotId / userId | studySpots._id / users._id | A space and user may each have many comments or replies. |
| comments.parentCommentId | comments._id | One top-level comment may have many direct replies. |
| crowdCheckIns.spotId / userId | studySpots._id / users._id | A space and user may each have many dated crowd observations. |

Referenced users, spaces, and parent comments must exist when a record is created. The application performs these reference checks and derives author identity from the authenticated session rather than accepting an arbitrary userId from a submitted form.

## Core feature coverage

The five collections support all ten core features in the updated StudySpot project proposal, including comments and questions, space comparison, and crowd trends.

| Core feature | Stored data and behavior |
| --- | --- |
| 1 Home Page and Study Space Directory | studySpots provides listings. reviews supplies rating averages and counts; crowdCheckIns supplies the newest current crowd status. Recent activity is derived from related timestamps. |
| 2 Search Filters and Sorting | Search name and building; filter studyTypes, noiseLevel, and amenities. Sort by name, average overall rating, or latest activity. Unrated spaces appear after rated spaces when sorting by rating. |
| 3 Study Space Details | Combine the listing and amenities with its reviews, comments, and crowd history. Display studySpots.updatedAt for basic information. |
| 4 Reviews and Multi Criteria Ratings | reviews stores author, text, four scores, and edit timestamps. Recalculate averages and count after creation, edits, and deletion. |
| 5 Submit and Manage Study Spaces | studySpots stores contributor ownership and all submitted information. Compare building plus roomOrArea for duplicate warnings; authorize contributor edits and removal. |
| 6 Favorites and Saved Spaces | users.favoriteSpotIds supports saving and unsaving spaces. Author fields in other collections provide links to personal submissions. |
| 7 Time Limited Crowd Check Ins | crowdCheckIns stores low, moderate, or busy with server timestamps. Reports become expired after two hours but remain in history. |
| 8 Comments and Questions | comments stores questions, observations, replies, authors, and times. parentCommentId connects replies; author checks govern edits and deletion. |
| 9 Study Space Comparison | Read two distinct studySpots and their amenities, review averages, and newest current crowd reports for a side-by-side view. |
| 10 Crowd Trends | Group retained crowdCheckIns by local weekday and hour, showing report counts and reported crowd patterns. |

Ratings, current status, selected comparison pairs, and trend summaries do not require additional collections. The application builds these views from the five collections above.

## Calculated views and indexes

## Rating averages and recent activity

For each space, calculate the arithmetic mean of each of the four rating fields across its reviews and display the review count. Display averages to one decimal place. When no reviews exist, the count is zero and averages are null, displayed as No ratings yet. These values are recalculated after a review changes.

Recent activity is the latest of the listing's updatedAt, its reviews' updatedAt, active comments' updatedAt, and crowd check-ins' createdAt. If no related content exists, use the listing's updatedAt. Queries may also list recently reviewed spaces using review timestamps.

## Comparison and crowd trends

The comparison view accepts exactly two distinct existing space IDs and reads the same details, rating averages, and current crowd status used elsewhere. It does not persist the selected pair.

For historical trends, use reports from the past 28 days and group createdAt by weekday and hour in America/New_York time. Include expired observations. Map low to 1, moderate to 2, and busy to 3, then calculate the mean reported crowd score and the number of reports in each bucket. Higher means indicate busier reported periods and lower means indicate quieter reported periods.

Display each bucket's report count and the distribution of low, moderate, and busy reports. Buckets with fewer than three reports show Insufficient reports; empty buckets show No reports. Patterns describe community submissions, not measured occupancy or a forecast.

## Planned indexes

| Collection | Index fields | Purpose |
| --- | --- | --- |
| users | username unique; email unique | Prevent duplicate normalized accounts. |
| reviews | spotId + userId unique | Enforce one review per user per space. |
| reviews | spotId + createdAt descending | Retrieve recent reviews for a space. |
| comments | spotId + createdAt ascending | Retrieve a space's discussion. |
| crowdCheckIns | spotId + createdAt descending | Retrieve recent reports and a space's history. |
| studySpots; reviews; crowdCheckIns | createdBy; userId; userId respectively | Retrieve each user's submitted content. |

Each collection also uses its primary _id index. The unique review index applies to the pair of fields together [2]. All other listed query indexes are ordinary indexes, including those on crowdCheckIns.

## Validation and initial data

## Shared validation and access

The server checks required fields and BSON types before writes. It trims human-entered strings, rejects empty required text, validates ObjectId references, and accepts only the specified enum values and score ranges. The review and comment text limits apply after trimming. All stored timestamps come from the server.

Registration and login validation follow course requirements. Passwords are hashed before storage. Only an authenticated author may modify their review, comment, or submitted space, and a user may change only their own favorites. Public pages omit password hashes and private account details. User text is escaped when rendered.

## Seed data

We will seed approximately 10 to 20 Stevens study spaces after checking their building, room or area, study types, and facilities. Unverified facilities use the documented unknown or null values. Each seeded listing references a team-managed user that already exists in users.

A separate development seed can include fictional users, reviews, question threads, and crowd reports for demonstration. It will include both reports younger than two hours and expired reports, with enough past observations to exercise weekday and hour trends. Demonstration observations will be identified as sample data and will not be represented as live campus conditions.

## Functional checks

| Check | Expected result |
| --- | --- |
| Favorites and ownership | Repeated favorites do not duplicate IDs. A student cannot edit another author's content. |
| Reviews | A second review for the same user and space is rejected. Edits and deletion update displayed averages and counts. |
| Comments and replies | A reply uses the same space as its parent. Deleted text is hidden while existing replies remain connected. |
| Crowd expiration | A report stops appearing as current at its two-hour boundary and remains available to trends. |
| Derived views | Both comparison columns match the corresponding detail pages. Empty ratings and sparse trends have explicit labels. |
| Space removal | Associated reviews, comments, check-ins, and favorite references are removed with the listing. |

## References

Course materials: Final Project - Database Proposal.pptx; Polling Application - Database Proposal.docx; the updated StudySpot Final Project Proposal and instructor feedback.

[1] MongoDB. MongoDB Extended JSON v2. https://www.mongodb.com/docs/manual/reference/mongodb-extended-json/

[2] MongoDB. Unique Indexes and Duplicate Values. https://www.mongodb.com/docs/manual/core/index-unique/

[3] MongoDB. TTL Indexes. https://www.mongodb.com/docs/manual/core/index-ttl/

## Example data

Reviews, ratings, comments and crowd observations are illustrative. Real seed locations and amenities require checking before use. The example library floor is for individual study; group work is not allowed there according to the library guide.
