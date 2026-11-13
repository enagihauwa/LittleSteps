# LittleSteps — Database Design

Status: **PROPOSAL v0.1** — implemented in TKT-010 and TKT-011. PostgreSQL + Prisma. IDs are UUIDs (`gen_random_uuid()`); timestamps are `timestamptz`.

## 1. Entity overview

```
Parent 1──* Child 1──* Progress *──1 Lesson *──1 Category
  │           │                        │
  │           ├──* ActivityAttempt *──1 Activity *──1 Lesson
  │           └──* ChildReward *──1 Reward          │
  ├──* RefreshSession                               └──* Question 1──* AnswerOption
  ├──* PasswordResetToken
  └──* ConsentRecord
```

Entities from the brief: Parent, Child, Category, Lesson, Activity, Question, AnswerOption, Progress, Reward, ChildReward, ActivityAttempt. Added for security/compliance: **RefreshSession**, **PasswordResetToken**, **ConsentRecord**.

## 2. Design principles

- **Isolation:** every learner-data table is reachable only through `Child.parentId`. Queries always filter by the owning parent (enforced in services; covered by isolation tests).
- **Minimisation:** child = nickname, age group, avatar key. No DOB, surname, photo, location or device identifiers. Attempts store no IP/user agent.
- **Content is not deleted:** content rows are unpublished (`isPublished=false`), not removed, so history stays valid (`Restrict` on content FKs from attempts/progress).
- **Learner data is erasable:** deleting a Parent cascades through Child to Progress, ActivityAttempt, ChildReward (right to erasure).
- **Extensibility:** activity `config` JSON and `ActivityType` enum allow new game types without schema change; reward `ruleType` + `ruleParams` allow new badge rules; slugs and `sortOrder` give stable content ordering.

## 3. Prisma schema proposal

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum AgeGroup       { AGE_2 AGE_3 AGE_4 AGE_5 }
enum ActivityType   { FLASHCARD MULTIPLE_CHOICE PICTURE_RECOGNITION MATCHING MEMORY PUZZLE SORTING COUNTING }
enum ProgressStatus { NOT_STARTED IN_PROGRESS COMPLETED }
enum AttemptStatus  { IN_PROGRESS COMPLETED ABANDONED }
enum RewardType     { BADGE MILESTONE }
enum RewardRule     { FIRST_LESSON LESSONS_COMPLETED CATEGORY_COMPLETED ALL_CATEGORIES_TRIED PERFECT_ACTIVITY }
enum ConsentType    { PRIVACY_NOTICE TERMS PARENTAL_CONSENT }

model Parent {
  id                   String   @id @default(uuid()) @db.Uuid
  email                String   @unique            // stored lower-cased and trimmed
  passwordHash         String
  displayName          String   @db.VarChar(60)
  breakReminderMinutes Int?     @default(20)       // null = off
  createdAt            DateTime @default(now())
  updatedAt            DateTime @updatedAt

  children      Child[]
  sessions      RefreshSession[]
  resetTokens   PasswordResetToken[]
  consents      ConsentRecord[]
}

model RefreshSession {
  id        String    @id @default(uuid()) @db.Uuid
  parentId  String    @db.Uuid
  familyId  String    @db.Uuid                  // rotation family for reuse detection
  tokenHash String    @unique                   // SHA-256 of opaque token
  expiresAt DateTime
  revokedAt DateTime?
  createdAt DateTime  @default(now())

  parent Parent @relation(fields: [parentId], references: [id], onDelete: Cascade)
  @@index([parentId])
  @@index([familyId])
  @@index([expiresAt])
}

model PasswordResetToken {
  id        String    @id @default(uuid()) @db.Uuid
  parentId  String    @db.Uuid
  tokenHash String    @unique
  expiresAt DateTime
  usedAt    DateTime?
  createdAt DateTime  @default(now())

  parent Parent @relation(fields: [parentId], references: [id], onDelete: Cascade)
  @@index([parentId])
}

model ConsentRecord {
  id         String      @id @default(uuid()) @db.Uuid
  parentId   String      @db.Uuid
  type       ConsentType
  version    String      @db.VarChar(20)        // e.g. "2026-11-01"
  acceptedAt DateTime    @default(now())

  parent Parent @relation(fields: [parentId], references: [id], onDelete: Cascade)
  @@index([parentId, type])
}

model Child {
  id        String   @id @default(uuid()) @db.Uuid
  parentId  String   @db.Uuid
  nickname  String   @db.VarChar(20)
  ageGroup  AgeGroup
  avatarKey String   @db.VarChar(40)            // validated against fixed list in shared package
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  parent   Parent            @relation(fields: [parentId], references: [id], onDelete: Cascade)
  progress Progress[]
  attempts ActivityAttempt[]
  rewards  ChildReward[]

  @@unique([parentId, nickname])
  @@index([parentId])
}

model Category {
  id          String   @id @default(uuid()) @db.Uuid
  slug        String   @unique                 // alphabet, numbers, colours-shapes, animals, objects
  title       String
  description String?
  iconKey     String
  colorToken  String                           // design-token name, e.g. "alphabet"
  sortOrder   Int
  isPublished Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  lessons Lesson[]
  @@index([isPublished, sortOrder])
}

model Lesson {
  id          String   @id @default(uuid()) @db.Uuid
  categoryId  String   @db.Uuid
  slug        String
  title       String
  iconKey     String?
  minAgeGroup AgeGroup @default(AGE_2)
  sortOrder   Int
  isPublished Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  category   Category          @relation(fields: [categoryId], references: [id], onDelete: Restrict)
  activities Activity[]
  progress   Progress[]
  attempts   ActivityAttempt[]

  @@unique([categoryId, slug])
  @@unique([categoryId, sortOrder])
  @@index([categoryId, isPublished])
}

model Activity {
  id          String       @id @default(uuid()) @db.Uuid
  lessonId    String       @db.Uuid
  type        ActivityType
  title       String
  instruction String?                           // visible text equivalent of spoken instruction
  audioKey    String?
  config      Json         @default("{}")       // type-specific settings (e.g. pairs count, bins)
  sortOrder   Int
  isPublished Boolean      @default(true)
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt

  lesson    Lesson            @relation(fields: [lessonId], references: [id], onDelete: Restrict)
  questions Question[]
  attempts  ActivityAttempt[]

  @@unique([lessonId, sortOrder])
}

model Question {
  id        String  @id @default(uuid()) @db.Uuid
  activityId String @db.Uuid
  prompt    String?                             // visible prompt
  audioKey  String?
  mediaKey  String?                             // image/illustration key
  sortOrder Int

  activity Activity       @relation(fields: [activityId], references: [id], onDelete: Cascade)
  options  AnswerOption[]

  @@unique([activityId, sortOrder])
}

model AnswerOption {
  id         String  @id @default(uuid()) @db.Uuid
  questionId String  @db.Uuid
  label      String?
  mediaKey   String?
  audioKey   String?
  isCorrect  Boolean @default(false)
  matchGroup String?                            // pairs for matching/sorting (e.g. bin id)
  sortOrder  Int

  question Question @relation(fields: [questionId], references: [id], onDelete: Cascade)
  @@unique([questionId, sortOrder])
}

model Progress {
  id            String         @id @default(uuid()) @db.Uuid
  childId       String         @db.Uuid
  lessonId      String         @db.Uuid
  status        ProgressStatus @default(NOT_STARTED)
  bestStars     Int            @default(0)      // 0..3; never decreases
  completedAt   DateTime?
  lastPlayedAt  DateTime?
  createdAt     DateTime       @default(now())
  updatedAt     DateTime       @updatedAt

  child  Child  @relation(fields: [childId], references: [id], onDelete: Cascade)
  lesson Lesson @relation(fields: [lessonId], references: [id], onDelete: Restrict)

  @@unique([childId, lessonId])
  @@index([childId, status])
}

model ActivityAttempt {
  id             String        @id @default(uuid()) @db.Uuid
  childId        String        @db.Uuid
  activityId     String        @db.Uuid
  lessonId       String        @db.Uuid         // denormalised for history/report queries
  status         AttemptStatus @default(IN_PROGRESS)
  stars          Int           @default(0)
  correctCount   Int           @default(0)
  totalQuestions Int           @default(0)
  hintsUsed      Int           @default(0)
  retries        Int           @default(0)
  answers        Json?                         // compact per-question outcomes
  startedAt      DateTime      @default(now())
  completedAt    DateTime?

  child    Child    @relation(fields: [childId], references: [id], onDelete: Cascade)
  activity Activity @relation(fields: [activityId], references: [id], onDelete: Restrict)
  lesson   Lesson   @relation(fields: [lessonId], references: [id], onDelete: Restrict)

  @@index([childId, startedAt(sort: Desc)])
  @@index([childId, lessonId])
  @@index([activityId])
}

model Reward {
  id          String     @id @default(uuid()) @db.Uuid
  code        String     @unique                // e.g. "first-lesson"
  title       String
  description String
  type        RewardType
  iconKey     String
  ruleType    RewardRule
  ruleParams  Json       @default("{}")         // e.g. { "count": 5 } or { "categorySlug": "alphabet" }
  sortOrder   Int
  isActive    Boolean    @default(true)

  awards ChildReward[]
}

model ChildReward {
  id        String   @id @default(uuid()) @db.Uuid
  childId   String   @db.Uuid
  rewardId  String   @db.Uuid
  attemptId String?  @db.Uuid                   // attempt that triggered it (informational)
  awardedAt DateTime @default(now())

  child  Child  @relation(fields: [childId], references: [id], onDelete: Cascade)
  reward Reward @relation(fields: [rewardId], references: [id], onDelete: Restrict)

  @@unique([childId, rewardId])                 // idempotent awarding
  @@index([childId, awardedAt])
}
```

Notes: Prisma version and `url`/config style (Prisma 6 vs. 7 `prisma.config.ts`) are pinned at TKT-010 after checking current stable docs. Case-insensitive unique email is achieved by normalising before write (alternatively the `citext` extension; decide in TKT-010).

## 4. Deletion behaviour

| Parent →                                     | Behaviour                                                                                              |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Parent deleted                               | Cascade: children, sessions, reset tokens, consents, and (via Child) progress, attempts, child rewards |
| Child deleted                                | Cascade: progress, attempts, child rewards                                                             |
| Category/Lesson/Activity/Reward              | `Restrict` if referenced; retire with `isPublished=false`/`isActive=false`                             |
| Question → AnswerOption, Activity → Question | Cascade (content internal)                                                                             |

Retention: expired/revoked sessions and used/expired reset tokens are purged by a scheduled cleanup (ticket TKT-087 or earlier housekeeping in TKT-023).

## 5. Index and constraint rationale

- `Child(parentId)`, `Child(parentId, nickname)`: list a parent's children, prevent duplicate nicknames.
- `Progress(childId, lessonId)` unique: one row per learner/lesson, enables upsert.
- `ActivityAttempt(childId, startedAt desc)`: history pagination; `(childId, lessonId)`: lesson aggregates.
- `ChildReward(childId, rewardId)` unique: awards are idempotent under concurrent requests.
- `Lesson(categoryId, sortOrder)` unique: stable ordering.
- CHECK constraints (added via SQL in migration): `bestStars BETWEEN 0 AND 3`, `stars BETWEEN 0 AND 3`, `breakReminderMinutes BETWEEN 5 AND 120`.

## 6. Seed data

`prisma/seed.ts` (idempotent, upsert by slug/code) loads: 5 categories, ~30 lessons, ~110 activities, rewards catalogue (~10), and a **dev-only** demo parent (`demo@littlesteps.local`, password from `SEED_DEMO_PASSWORD`, never created when `NODE_ENV=production`). Seed content is real learning content; the demo parent is mock data and clearly labelled.

## 7. Future expansion (no redesign required)

- Locales: add `ContentTranslation(entityType, entityId, locale, fields)` or locale columns.
- Educators/classrooms: add `Organisation`, `Membership`, and let `Child` optionally belong to a class.
- New activity types: extend enum + `config` schema.
- Per-skill mastery: add `Skill` and map activities to skills; attempts already store detail.
