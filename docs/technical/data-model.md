# Data model and persistence

Tags follow `docs/product/decision-log.md`. The **entities and relationships** come from the PRD and the concept paper. The **schema** is **[RECOMMENDED]**.

## 1. Source data: Junior Training Sheet V7.0

File: `/source-data/Junior_Training_Sheet_V7.0.xlsx`. The prototype's extraction is `/source-data/extraction/extract_sheet.py`, which produces `/source-data/problems.extracted.json`.

### 1.1 Facts verified from the file

| Fact | Value |
|---|---|
| Tabs | Info, FAQ, A, B, C1, C2, D1, D2, D3, Topics, Checklist |
| Problem rows per level | A 205 · B 177 · C1 162 · C2 167 · D1 147 · D2 144 · D3 156 = **1,158 rows** |
| Unique problem codes | **1,146** (12 codes repeat, OQ-18) |
| Rows with no name (code only) | 226 → show the code as the name |
| Rows with a video solution | 249 (213 `HYPERLINK()` formulas + 36 plain cell hyperlinks; H-7) |
| Rows with a Topics-tab entry | 897 matched (the Topics tab has 895 rows). **261 rows have no topic and no difficulty** ("Untagged"). |
| Judges | Codeforces 772 · UVa 220 · SPOJ 66 · TopCoder 54 · Other 23 · HackerRank 8 · CodeChef 5 · POJ 4 · LiveArchive 3 · AtCoder 3 |
| Topic families (first tag) | graph 158, adhoc 158 (was 157, a typo; H-7), math 157, dp 115, geometry 72, greedy 63, implementation 33, segment tree 27, brute force 26, string processing 21, binary search 18, data structures 17, two pointers 12, backtrack 6, game theory 5, rmq 4, simulation 3, bst 1, search 1, untagged 261. The tag spelling "adhock" was folded into "adhoc". |
| Row colours (Info tab legend) | `FFEAD1DC` pink = basic knowledge problem · `FFD5A6BD` purple = harder knowledge problem · `FF00FF00` bright green = easier problem ("easier level than the current sheet page", 67 rows). `FFD9EAD3` (90 Div2-A rows in A and B) is not in the legend and is ignored. Decided as H-7 (Q-3), following the sheet's own legend. |
| Lesson rows | Rows whose name or code cell is a YouTube HYPERLINK ("Watch – …") are lesson headers for the following set. The prototype extraction attached 35 distinct lesson headings to problems. **Re-verify the exact count in the production importer.** |
| Per-problem personal columns in each level tab | Status, Submit Count, Reading / Thinking / Coding / Debug Time (m), Total Time, Problem Level /10, By yourself?, Category, 1–2 line Comments. These are the **author's own tracking fields** and map naturally to this app's attempt data (import/export is [OPEN] OQ-31). |
| Subtopics (v2) | The tags after the first tag of each Topics-tab entry. Skip bracketed author notes (any tag containing "[" or "]", including comma-split fragments such as "[use scanf") and "NA…" placeholders; keep the rest as written (lower-cased), de-duplicated per problem. With these rules **Graph has 84 distinct subtopics** (DFS 38 problems, Max-flow 26, BFS 19…). See `source-data/extraction/gen_problems.py`. Merging or splitting tags is [OPEN] OQ-34. |
| Pacing (FAQ tab) | ≤2.5 → 20 min · ≤3.5 → 30 · ≤4.5 → 40 · ≤5.25 → 60 · ≤5.75 → 75 · else 90 |

### 1.2 Importer requirements
- **[RECOMMENDED]** Run the importer at **build time**, producing a versioned catalog (`catalog_version = "jts-7.0"`) shipped inside the app. Don't parse the .xlsx at runtime.
- Keep the sheet order (`seq` per level and a global `seq`).
- Parse `HYPERLINK("url","text")` formulas for URLs. Derive the judge from the code or URL prefix (as the prototype does).
- **Never invent** topics, counts or metadata (concept §9). Missing values stay null.
- **Codeforces ratings:** fetch them from the Codeforces API (`problemset.problems`) at build time or on first run, cache them, and treat them as optional.
- Snapshot-test the importer: the totals in §1.1 must reproduce exactly.

## 2. Entity overview

```
Level 1─* Problem *─* Topic        (problem_topic: family = first tag [ACCEPTED]; all tags kept for OQ-16)
Problem 1─* LessonVideo (watch-first videos preceding the problem's set)
Problem 1─* Attempt 1─* AttemptEvent      (event log = source of truth for time & outcome)
Attempt *─1 Session (practice session the time accrued in)
DailyPlan 1─* PlanItem *─1 Problem        (today's sequence — rules [OPEN] OQ-1)
Challenge (scope: level | topic | topicLevel) — progress derived, not stored
Habit, SessionSettings, AppearanceSettings — single-row settings
LessonWatched (problem/video → watched_at)
Verdict (synced submission events, later)
```

**Derived, never stored as truth:** problem status (done, deferred, untouched), done counts per level, topic and challenge, history day aggregates. These are computed from attempts and events. Cache them in SQL views or materialised tables that are rebuilt on change.

## 3. Schema sketch [RECOMMENDED] (SQLite)

```sql
-- Catalog (read-only, shipped)
CREATE TABLE level   (id TEXT PRIMARY KEY, seq INT NOT NULL, title TEXT);               -- 'A','B','C1',…
CREATE TABLE problem (
  id TEXT PRIMARY KEY,                -- stable id: judge-specific code, e.g. 'CF515-D2-C'
  name TEXT,                          -- null → UI shows code
  url TEXT, judge TEXT NOT NULL,
  difficulty REAL,                    -- /10, null for 261 rows
  kind TEXT CHECK (kind IN ('knowledge','knowledge_hard','easier')),  -- from row colour, nullable
  video_url TEXT, resources_json TEXT,
  cf_rating INT,                      -- nullable, from Codeforces API
  catalog_version TEXT NOT NULL
);
CREATE TABLE level_problem (level_id TEXT, problem_id TEXT, seq INT, PRIMARY KEY(level_id, seq));  -- handles duplicates across levels
CREATE TABLE topic (id TEXT PRIMARY KEY, label TEXT NOT NULL);                       -- 'graph' → 'Graph'
CREATE TABLE problem_topic (problem_id TEXT, topic_id TEXT, is_family INT, PRIMARY KEY(problem_id, topic_id));
CREATE TABLE problem_subtopic (problem_id TEXT, family_id TEXT, tag TEXT, seq INT, PRIMARY KEY(problem_id, tag));  -- tags after the first, as written (FR-66)
CREATE TABLE lesson_video (id TEXT PRIMARY KEY, title TEXT, url TEXT, level_id TEXT, before_seq INT);  -- precedes level seq

-- Personal data
CREATE TABLE session (id TEXT PRIMARY KEY, started_at TEXT, ended_at TEXT);
CREATE TABLE attempt (
  id TEXT PRIMARY KEY, problem_id TEXT NOT NULL, session_id TEXT,
  created_at TEXT NOT NULL,
  target_sec INT,                     -- frozen at start (BR-10)
  target_source TEXT CHECK (target_source IN ('default','sheet')),
  clock_mode TEXT CHECK (clock_mode IN ('countdown','stopwatch'))
);
CREATE TABLE attempt_event (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  attempt_id TEXT NOT NULL,
  type TEXT NOT NULL,                 -- see state-management.md §2
  at_wall TEXT NOT NULL,              -- ISO-8601 with offset (for calendar)
  at_mono_ms INTEGER NOT NULL,        -- monotonic ms since boot epoch (for durations)
  boot_id TEXT NOT NULL,              -- detects reboots between events
  payload_json TEXT,                  -- e.g. {"phase":"think"} {"verdict":"WA on test 4"}
  undoes_seq INTEGER                  -- compensating event for Undo
);
CREATE TABLE heartbeat (attempt_id TEXT PRIMARY KEY, at_wall TEXT, at_mono_ms INTEGER, boot_id TEXT); -- ≥1 Hz while running
CREATE TABLE plan_item (date TEXT, seq INT, problem_id TEXT, origin TEXT, PRIMARY KEY(date, seq));    -- OQ-1; origin: sheet | revision | resume (H-19) | extra | extra-revision (H-25: outside the plan; their events have no session_id)
CREATE TABLE lesson_watched (video_id TEXT PRIMARY KEY, watched_at TEXT);
CREATE TABLE challenge (
  id TEXT PRIMARY KEY, kind TEXT CHECK (kind IN ('level','topic','topicLevel')),
  level_id TEXT, topic_id TEXT, start_date TEXT NOT NULL, due_date TEXT NOT NULL,
  created_at TEXT, deleted_at TEXT
);
CREATE TABLE settings (key TEXT PRIMARY KEY, value_json TEXT NOT NULL);   -- habit, session, appearance, ui
CREATE TABLE schema_migrations (version INT PRIMARY KEY, applied_at TEXT);
```

### 3.1 Settings keys and defaults (from the prototype)

| Key | Default | Source |
|---|---|---|
| `habit` | `{on:true, time:"20:00", minutes:60, days:[Sat..Thu true, Fri false], remind:"10", autoStart:true}` | [ACCEPTED] |
| `session` | `{ends:"time", minutes:90, problems:3, onEnd:"summary", problemMin:30, sheetPacing:false, clock:"countdown"}` | problemMin 30 [APPROVED]; the rest [ACCEPTED] |
| `appearance` | `{theme:"light", palette:"teal"}` | palette [APPROVED]; following the OS theme by default is [OPEN] |
| `ui` | `{expanded:true, problemsMode:"level", level:"C1", historyView:"month", historyMetric:"solved"}` | prototype defaults. Persisting UI state is [RECOMMENDED]. |

## 4. Derivations (must match the prototype)

| Value | Rule |
|---|---|
| Problem status | Last outcome wins, except that **accepted / with help beats a later deferral**: `accepted` if any non-undone `accepted` event exists (`helped` if that attempt is marked help); else `deferred` if the latest attempt with time was left unfinished; else `todo`. |
| Done count | The number of problems with status accepted or helped (BR-1). Unique by problem id. |
| Attempt time | The sum of running intervals (start/resume → pause/defer/accept/reset). Reset removes the attempt's time. |
| Phase time | Running time split by the active `phase_changed` (default Read). |
| Day aggregates (History) | Per local calendar day: solved = first acceptance that day; helped; deferred; minutes = running time inside the day (split at midnight). |
| Subtopic progress (Learning) | Per (family, tag): n = problems with the tag, done = done problems; first = global sheet order of its first problem → level of first appearance; state per FR-69; main list per FR-69a. Must match `prototype/src/explore/Problems.tsx` `subtopicsOf()` / `splitSubs()`. |
| Challenge | See BR-11…13 and `prototype/src/explore/Settings.tsx` `progressOf()`. |
| Habit "kept" (removed from the UI) | Not needed. |
| Revision (H-19) | A new attempt on a problem that is already done is a **revision**: its first event carries `{revision: true}`. Revision attempts are left out of the problem status, the first acceptance, the session's accepted count and the daily target; their running time still counts in History. The Revision list (`revisionList` in `packages/core/src/domain/revision.ts`) holds problems that are deferred, helped, or accepted after more than 2× the attempt's target; one leaves it when a revision is accepted without help within 2× its target (or, if unfinished, when it is accepted). |

## 5. Persistence requirements

| # | Requirement | Tag |
|---|---|---|
| P1 | Local only, with no account or cloud. | [CONCEPT] |
| P2 | SQLite in WAL mode; every domain change in a transaction; `synchronous=NORMAL` or `FULL` for events. | [RECOMMENDED] |
| P3 | A heartbeat at least once per second while an attempt is running, so a crash loses at most 1 s. | [RECOMMENDED] |
| P4 | Versioned migrations; automatic backup (copy of the DB) before each migration and daily (keep 7). | [RECOMMENDED] |
| P5 | The catalog version is stored with every attempt, so a future sheet update can migrate (OQ-33). | [RECOMMENDED] |
| P6 | Location: the OS app-data directory via the platform layer (see `platform-integration.md` §6). Never next to the executable. | [RECOMMENDED] |
| P7 | Export or import for user-owned backups (JSON). Sheet-format export is [OPEN] OQ-31. | [RECOMMENDED] |
