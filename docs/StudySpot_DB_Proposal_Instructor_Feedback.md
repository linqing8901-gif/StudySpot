# StudySpot Database Proposal Instructor Feedback

Recorded on November 18, 2026, from the instructor feedback supplied in this conversation.

## 中文要点

老师肯定了五个集合的组织方式，以及用户、学习空间、评价、评论和拥挤签到之间的关系设计。

后续开发需要关注以下几点。

1. 拥挤签到过期后，历史记录仍应能够用于趋势分析。过期时间决定报告是否计入当前状态，历史记录需要保留。
2. 每位用户对每个学习空间提交一条评价的限制，应考虑在 MongoDB 层落实。老师建议考虑用户 ID 与学习空间 ID 的复合唯一索引。
3. 使用父评论引用支持回复时，需要处理已经有回复的评论被删除的情况。现有 isDeleted 字段是这一设计的起点。
4. 需要考虑同一个学习空间因用户输入的名称略有不同而重复创建的问题。

老师明确允许最终数据库结构随开发调整。字段可以增加、删除或重新组织，最终 schema 无须与这次数据库提案完全一致。这份提案用于展示团队最初如何理解数据、集合和关联关系。

## Original instructor feedback

Good job on your database proposal. I like how you've organized your collections and clearly defined the relationships between users, study spots, reviews, comments, and crowd check-ins.

A few things to keep in mind as you begin development:

1. **Crowd Check-Ins:** I like that you're storing crowd reports separately and including expiration times. Since you're also implementing crowd trends, make sure expired observations remain available for historical analysis. Expiration should determine whether a report counts as current, not necessarily whether the record gets deleted.
2. **Reviews:** Your approach of limiting users to one review per study spot makes sense. Consider how you'll enforce that restriction in MongoDB, such as using a compound unique index on the user and study spot IDs.
3. **Comments:** I like your approach of using parent comment references for replies. Think about how you'll handle deleted comments that already have replies, which you've started addressing with your `isDeleted` field.
4. **Study Spaces:** Consider how you'll prevent duplicate study spots from being created, especially when users might enter slightly different names for the same location.

One important thing I want to emphasize: **Your final database schema will almost certainly change as you develop your application, and that's completely expected.** The purpose of this assignment is to see how you're initially conceptualizing your data, collections, and relationships.

Once you begin implementing your features, you'll likely discover that certain fields need to be added, removed, or reorganized. That's a normal part of development.

Your final database schema does NOT have to match this proposal. I expect changes as development progresses, so don't feel obligated to stick with this exact structure.
