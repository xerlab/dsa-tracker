# DSA Tracker — Product Concept Paper

## 1. Executive Summary

DSA Tracker is a lightweight, local-first desktop utility that helps programmers develop consistent problem-solving skills through structured practice, effortless tracking, and meaningful progress feedback.

The application uses Mostafa Saad's Junior Training Sheet as its initial problem bank, preserving the author's training methodology, original problem sequence, levels, topic classifications, and educational resources.

Instead of replacing the training sheet with another complex dashboard, the application addresses the gaps in the spreadsheet-based learning experience, particularly manual tracking, daily practice planning, time management, unfinished problems, and performance assessment.

The application operates exclusively as a system tray utility for Windows and Linux, remaining accessible throughout the user's normal programming workflow.

**Core philosophy:**

The programmer should spend time solving problems, not managing their problem-solving process.

---

## 2. Background and Problem Statement

Mostafa Saad's Junior Training Sheet provides a structured curriculum for developing algorithmic problem-solving skills through approximately 900 problems.

The sheet already establishes an educational structure through:

- Progressive training levels.
- Algorithm and data structure classifications.
- Curated problem sequences.
- Difficulty information.
- Online judge links.
- Educational resources and solution videos.

However, a spreadsheet is primarily a static educational resource rather than an active practice environment.

The learner must manually manage several responsibilities:

- Decide which problem to solve next.
- Establish a daily practice routine.
- Track completed and unfinished problems.
- Measure problem-solving time.
- Record unsuccessful attempts.
- Identify which topics have been practiced.
- Monitor long-term progress.
- Return to previously difficult problems.
- Locate relevant educational resources.
- Maintain consistency over extended periods.

These activities create friction around the actual learning process.

The opportunity is to preserve the educational methodology of the original sheet while introducing a lightweight interaction and tracking layer that makes daily practice easier.

---

## 3. Product Vision

Build a calm, unobtrusive problem-solving companion that:

- Guides the learner toward the next appropriate problem.
- Makes daily practice immediately accessible.
- Automatically records meaningful information wherever possible.
- Helps the learner understand their progress.
- Supports structured topic mastery.
- Encourages consistency without introducing unnecessary pressure.
- Reduces manual administrative work.

The product should become a natural part of the programmer's daily desktop environment.

It should not demand continuous attention or require the user to repeatedly interact with it while solving problems.

**Track comprehensively. Display selectively. Interrupt rarely.**

---

## 4. Target Users

### Primary audience

Programmers following structured DSA and competitive programming training resources.

This includes:

- Computer science and engineering students.
- Junior software engineers.
- Competitive programming beginners and intermediate learners.
- Self-directed computer science learners.
- Developers preparing for technical interviews.

### Primary user characteristics

- Uses an external browser to access programming problems.
- Uses an external IDE or code editor.
- Practices regularly or wants to develop a consistent practice habit.
- Benefits from structured learning progression.
- Wants to understand topic coverage and weaknesses.
- Prefers lightweight utilities over complex productivity platforms.

### Initial use case

A programmer following Mostafa Saad's Junior Training Sheet who wants to solve a configurable number of problems every day while automatically maintaining their training history.

---

## 5. Jobs to Be Done

### Functional jobs

When I begin my daily problem-solving practice, I want to immediately know which problem to solve next.

When I start a problem, I want its page to open and time tracking to begin through a single interaction.

When I receive an accepted submission, I want to record the result quickly and move forward.

When I cannot solve a problem, I want to preserve my effort and return to it later without losing progress.

When I study a particular algorithm or data structure, I want to practice problems associated with that topic.

When I review my learning progress, I want to understand what I have completed and what remains.

### Emotional jobs

- Feel organized without spending time organizing.
- Develop confidence through visible progress.
- Maintain continuity after interruptions.
- Avoid feeling overwhelmed by the size of the training curriculum.
- Focus on learning rather than managing statistics.

---

## 6. Product Positioning

DSA Tracker is a personal problem-solving practice utility.

It is not:

- A competitive programming platform.
- An online judge.
- A code editor.
- A learning management system.
- A traditional task manager.
- A gamified productivity application.
- A replacement for the original educational curriculum.

The application exists alongside the programmer's established tools.

The browser remains the place for reading problems and submitting solutions.

The IDE remains the place for implementation.

DSA Tracker manages the continuity, timing, outcomes, and progression of practice.

---

## 7. Product Principles

### 7.1 Minimize manual work

Prefer automatic tracking over manual categorization and repetitive user input.

Every required interaction should provide a clear benefit to the learning process.

### 7.2 Calm technology

The application should remain in the periphery of the user's attention.

It should communicate important information without competing with the problem-solving activity.

### 7.3 Immediate accessibility

Frequently used actions must be accessible directly from the system tray.

Starting a problem or recording acceptance should require minimal effort.

### 7.4 Progressive disclosure

Expose only information relevant to the user's current activity.

Historical information, detailed statistics, and advanced practice configuration should be accessible on demand.

### 7.5 Preserve the original curriculum

The training sheet defines the educational content and classification structure.

The application adds interaction, automation, planning, and personal progress tracking without unnecessarily replacing the curriculum.

### 7.6 Preserve learning effort

An unfinished problem still represents valuable learning activity.

The application should distinguish unsuccessful attempts from inactivity.

### 7.7 Meaningful measurement

Collect objective information and avoid misleading performance scores.

Time spent solving a problem is not necessarily a direct indicator of competence.

### 7.8 Local ownership

The user's practice history and progress belong to the user and should remain available locally.

---

## 8. Product Scope

The product consists of five connected capabilities:

1. Structured problem bank.
2. Daily practice management.
3. Active problem-solving control.
4. Activity and historical tracking.
5. Training progression and topic coverage.

These capabilities share a single source of progress data.

Solving a problem through one practice mode must automatically update its relevant level, topics, overall completion, and activity history.

---

## 9. Source Curriculum

Primary source:

Mostafa Saad's Junior Training Sheet.

https://docs.google.com/spreadsheets/d/1iJZWP2nS_OB3kCTjq8L6TrJJ4o-5lhxDOyTaocSYc-k/edit

The original spreadsheet may contain:

- Problem titles.
- Problem identifiers.
- Training levels.
- Algorithmic topics.
- Difficulty ratings.
- Problem URLs.
- Video solution links.
- Editorial links.
- Educational classifications.
- Original problem sequences.

The actual spreadsheet must be inspected before finalizing its data model or classification structure.

Do not invent missing topics, problem counts, or educational metadata.

A problem may belong to multiple topics while maintaining a single underlying identity and personal solving history.

The source spreadsheet remains unchanged. All personal progress is maintained inside the application.

---

## 10. Practice Modes

The application should support different learning objectives through a shared practice experience.

### 10.1 Structured practice

Follow the original training sheet's progression and problem order.

This is the default learning mode.

### 10.2 Topic-focused practice

Select a particular algorithm or data structure and establish a dedicated practice sequence.

For example, a learner studying backtracking can select that topic and practice its associated problems.

All completed problems also contribute to overall curriculum progress.

### 10.3 Custom practice

Select problems using combinations of available filters:

- Level.
- Topic.
- Difficulty.
- Completion status.
- Previous attempts.

### 10.4 Blind practice

Hide topic classifications when solving problems so that the learner independently identifies the appropriate algorithmic approach.

### 10.5 Revision and upsolving

Return to previously unfinished, difficult, or assisted problems.

These modes should primarily influence problem selection and sequencing rather than create completely different interfaces.

Their relative MVP priority should be evaluated during PRD development.

---

## 11. Daily Practice Model

The user establishes a configurable daily practice target.

For example:

Solve three problems per day.

The application creates or maintains a daily problem sequence according to the selected training mode.

It presents only the current problem in the primary interaction surface.

The user should not need to repeatedly browse the full problem bank to decide what to solve next.

The daily practice experience should support:

- Starting the current problem.
- Returning to previous problems.
- Moving to the next problem.
- Preserving unfinished attempts.
- Continuing beyond the daily target.
- Resuming interrupted practice.
- Changing the practice plan.

The product should distinguish between:

- Problems attempted.
- Problems accepted.
- Problems deferred.
- Time spent practicing.

Completing a daily target and completing a practice session are related but separate concepts.

A learner may spend meaningful time practicing without receiving an accepted submission.

---

## 12. Application Experience

The application is a tray-only desktop utility.

There is no conventional full-screen desktop dashboard in the intended product experience.

The tray popup expands vertically upward through three connected layers.

The bottom layer remains anchored near the operating system's system tray.

### Layer 01 — Actions

The permanently accessible primary interaction surface.

Contains the current problem, timer, essential controls, and session status.

### Layer 02 — Activity and History

Contains a compact GitHub-style activity grid.

A compact representation of activity remains visible even when the application is in its default collapsed state.

Expanding this layer provides access to monthly practice history and more detailed historical information.

### Layer 03 — Training Overview

Provides access to:

- Overall problem bank progress.
- Progress by training level.
- Progress by algorithmic topic.
- Problem classification and filtering.
- Topic-focused practice.
- Revision and unfinished problems.
- Practice configuration.

The user expands the application upward when more information is needed.

The default experience remains compact and focused on daily practice.

---

## 13. Actions Card

### 13.1 Purpose

The Actions Card is the most important component of the product.

It functions as a compact control surface for the current problem-solving activity.

Its purpose is not to display analytics or provide access to every application feature.

The programmer should be able to start a problem, track time, access assistance, record the result, and continue practicing through this component.

### 13.2 Current structural direction

The latest agreed structural concept consists of two horizontal rows.

#### Main content row

Left:

- Circular problem timer.
- Integrated start, pause, and resume interaction.
- Countdown progress indication when applicable.

Center:

- Current problem title.
- Subtitle containing relevant difficulty, level, and topic information.

Right:

- Previous problem control.
- Accepted control.
- Video solution control.
- Next problem control.

The previous and next controls should use chevron icons.

The timer circle itself contains the start interaction rather than requiring a separate large start button.

The action controls are aligned with the problem title block rather than occupying a separate large row.

#### Bottom status row

A single horizontal line containing:

- Current attempt status at the far left.
- Overall session timer at the far right.

This replaces the previously considered daily progress stepper.

Do not duplicate the overall session timer elsewhere in the card.

### 13.3 Interaction hierarchy

The most important actions are:

1. Start and open the problem.
2. Record acceptance.
3. Pause or resume tracking.
4. Navigate between problems.
5. Access the video solution.

These actions should be directly accessible where appropriate.

Less frequent actions should be available contextually.

### 13.4 Design exclusions

The Actions Card should not contain:

- A daily problem list.
- Large analytics charts.
- A radar chart.
- Separate reading, thinking, coding, and debugging controls.
- Multiple competing timers.
- Large collections of action buttons.
- Detailed submission history.
- A full notes editor.
- A large progress dashboard.

Earlier concepts included manual solving-phase tracking. This was reconsidered because it introduces additional work and interrupts the problem-solving activity.

The current direction is to replace unnecessary manual tracking with more objective and automatic measurements.

---

## 14. Start and Open Interaction

The user should be able to open the current problem and start timing through one interaction inside the circular timer.

However, simply opening the browser immediately can create uncertainty about whether the timer has started.

The experience should provide clear feedback before or during the browser transition.

The intended interaction is:

1. User activates the circular start control.
2. The application starts tracking the attempt.
3. The timer visually transitions into its active state.
4. The application communicates that tracking has started and the problem is opening.
5. The original problem opens in the browser.

The transition should feel immediate and purposeful.

It must not introduce decorative animation, unnecessary delays, or flashing transitions.

The interaction should also handle failed browser launches gracefully.

Opening the problem title or an external link independently should not unexpectedly reset or start another attempt.

---

## 15. Timing Model

The product has two primary timing concepts.

### 15.1 Current problem timer

Measures active time associated with the current problem attempt.

Supports:

- Stopwatch mode.
- Countdown mode.
- Pause and resume.
- Configurable time targets.
- Overtime tracking.

Countdown expiration should not automatically terminate the attempt or classify it as unsuccessful.

The learner can continue solving beyond the configured time.

### 15.2 Overall session timer

Measures accumulated practice time throughout the current practice session.

It includes time spent solving multiple problems.

It should exclude explicitly paused intervals and breaks when no attempt is active.

The session timer is secondary to the current problem timer and appears at the far right of the Actions Card's bottom status row.

### 15.3 Continuity

Closing the tray popup must not interrupt timing.

The product must preserve recorded effort when:

- The user pauses.
- The user switches problems.
- The application closes unexpectedly.
- The computer restarts.
- The computer enters sleep mode.
- The user resumes practice later.

The exact session recovery and interruption policies should be clarified during PRD development.

---

## 16. Problem Lifecycle

The product should support more than a simple solved/unsolved checkbox.

A problem may pass through several situations during practice.

### Ready

The problem is selected but the attempt has not started.

### Solving

An attempt is active and time is being recorded.

### Paused

The attempt is temporarily suspended.

### Submitted

A solution has been submitted to the online judge.

### Unaccepted

The judge reports an unsuccessful verdict.

The learner can continue solving without ending the attempt.

### Accepted

The problem has received an accepted verdict or the user has manually recorded acceptance.

### Deferred

The learner has stopped working on the problem for now and intends to return later.

### Revision

The learner wants to revisit a previously attempted or solved problem for educational purposes.

These situations are not necessarily mutually exclusive long-term problem statuses.

The PRD should distinguish:

- Problem completion state.
- Attempt lifecycle state.
- Submission verdict.
- Assistance history.
- Revision and deferment attributes.

This distinction is necessary to preserve accurate learning history.

---

## 17. Acceptance and Submission Tracking

Recording a successful outcome should be extremely fast.

### Manual acceptance

The Actions Card includes a directly accessible Accepted control.

The user should not need to open a menu or complete a form after every successful solution.

Accidental acceptance should be reversible.

### Automatic acceptance

Where supported by the online judge, the application should investigate automatic submission synchronization.

Potentially available information includes:

- Submission time.
- Problem identifier.
- Verdict.
- Submission count.
- Programming language.
- Accepted submissions.
- Unsuccessful submissions.

Codeforces provides a potential starting point for this capability through its documented API.

However, the problem bank may include multiple judges with different integration capabilities.

The PRD should investigate feasibility before making automatic tracking a mandatory MVP dependency.

Manual acceptance must remain available.

### Unsuccessful verdicts

A wrong answer, runtime error, compilation error, or time limit exceeded should not automatically terminate an attempt.

These are events within the solving process.

The application should preserve them where reliable submission data is available.

### Completion behavior

After acceptance:

- Preserve the attempt.
- Stop its timer.
- Update the relevant progress information.
- Make the next problem available.

Do not automatically open another problem or start a new timer without explicit user intent.

The learner should retain control over natural stopping points.

---

## 18. Unfinished Problems

Not every practice attempt results in acceptance.

The product must accommodate situations such as:

- The learner cannot identify a solution.
- The learner lacks prerequisite knowledge.
- The problem exceeds the available practice time.
- The learner becomes interrupted.
- The learner wants to study an editorial.
- The learner wants to move to another problem.
- The learner has submitted an incorrect solution.
- The learner wants to return later.

The application should preserve the attempt and recorded duration.

A deferred problem should remain available for future practice.

It must not be counted as solved.

Navigation between problems should not silently discard unfinished attempts.

The UX should make these situations easy to handle without forcing the user through lengthy confirmation dialogs or repetitive outcome forms.

Claude should explore whether deferring, skipping, pausing, and ending an attempt require distinct user-facing actions or can be simplified into a more coherent interaction model.

---

## 19. Educational Assistance

The original training sheet may provide video solutions and educational links.

The Actions Card should offer immediate access to the current problem's video solution where available.

When the user opens a solution through the application, the application can record that assistance was accessed.

However:

- Opening a solution does not mean the problem has been solved.
- Opening a solution does not establish how much assistance the learner actually used.
- Assistance obtained outside the application may not be observable.
- Assisted learning should not be presented as a failure.

The product may provide revision opportunities after assisted attempts.

The PRD should evaluate how to distinguish independent practice from assisted practice without creating excessive manual reporting.

---

## 20. Activity and History

The application contains two conceptually different types of grid visualization.

These must not be confused.

### 20.1 Historical activity grid

A GitHub-style contribution grid representing practice over time.

Its purpose is to communicate consistency and historical activity.

It may represent:

- Days practiced.
- Problems attempted.
- Problems accepted.
- Practice duration.

The compact activity grid remains visible above the Actions Card.

An expanded view should provide monthly history and access to the underlying activity.

### 20.2 Curriculum progress grid

A grid representing the problems within the training curriculum rather than calendar dates.

Its purpose is to communicate completion and coverage.

The user should be able to inspect:

- Problems within a selected level.
- Problem completion states.
- Topic coverage within a selected level.
- Overall curriculum progress.

The grid should support switching between relevant views and filters without duplicating the underlying progress data.

The exact grid encoding, cell states, selection behavior, and view controls remain open for UX exploration.

---

## 21. Level Progress

The original training sheet organizes problems into progressive training levels.

The application should preserve this structure.

The initial visual direction uses a circular progress ring around each level's identifier.

For example:

A, B, C1, C2, D1, D2, D3.

The actual levels and associated metadata must be verified against the source spreadsheet.

The user should be able to:

- Understand completion across levels.
- Select a level.
- Inspect its problems.
- Continue its sequence.
- Identify unfinished problems.
- Filter its problems by topic.

Level cards should remain compact.

The exact statistics and details included within each level card have not been finalized.

---

## 22. Topic Progress and Mastery

Topic-based learning is a fundamental capability of the product.

The learner should be able to select a topic, understand their existing coverage, and establish a practice sequence focused on that topic.

For example, after studying binary search, the learner can select binary search and work through associated problems.

The initial structural concept contains:

- A compact topic navigation sidebar or equivalent selection mechanism.
- A detail area for the selected topic.
- Topic completion information.
- Relevant problem selection.
- A clear action for starting focused practice.

All topic-focused practice contributes to overall sheet and level progress.

A single solved problem may contribute to multiple topic classifications while counting only once toward overall unique problem completion.

Completion percentage should not automatically be interpreted as mastery.

The product may later investigate more meaningful evidence of understanding, including independent solving, revision outcomes, and difficulty progression.

The presentation of topic progress remains open for design exploration.

---

## 23. Performance Measurement

The application should collect useful information without creating additional administrative work.

Potential metrics include:

- Total active practice time.
- Time spent on individual problems.
- Number of problems attempted.
- Number of unique problems accepted.
- Number of submissions.
- First-submission acceptance rate.
- Time to first submission.
- Time from first submission to acceptance.
- Number of deferred problems.
- Number of revision attempts.
- Recorded assistance access.
- Progress across comparable difficulty ranges.

The product should not attempt to infer exact reading, thinking, coding, or debugging durations from submission timestamps alone.

Earlier concepts proposed manually switching between solving phases and representing those durations through a radar chart.

This approach is currently deprioritized because the interaction cost may exceed its educational value.

Detailed performance information belongs in expanded views rather than the Actions Card.

Claude should investigate which metrics genuinely help the learner make better practice decisions and remove measurements that exist only for visual appeal.

---

## 24. Notifications and Peripheral Awareness

The application should communicate useful events without repeatedly interrupting the programmer.

Potential notifications include:

- Countdown target reached.
- Accepted submission detected.
- Daily target achieved.
- Configurable practice reminder.

The application should also explore how the operating system's tray or taskbar can communicate current timing and attempt status without requiring the main popup to remain open.

The feasibility of these interactions differs between Windows and Linux and requires technical investigation.

Notifications should be optional and restrained.

Routine events should primarily receive silent visual feedback.

---

## 25. Design System Reference

A previous desktop application named Mawaqeet (مواقيت) exists and serves as a reference for the new application's design system.

Its project files may be supplied alongside this concept paper.

When available, inspect them to understand:

- Existing design foundations.
- Reusable components.
- Interaction patterns.
- Layout conventions.
- Tray behavior.
- Theme support.
- Component states.

The objective is to reuse the established design language rather than invent a completely unrelated visual identity.

Do not assume specific colors, typography, dimensions, or component implementations before inspecting the actual files.

Do not transfer unrelated Mawaqeet business functionality into this application.

Focus first on information architecture, UX structure, interaction behavior, and functional requirements.

Visual styling should follow the validated design system later.

---

## 26. Platform and Technical Direction

The product is intended to be:

- A desktop system tray application.
- Local-first.
- Lightweight.
- Responsive.
- Reliable during extended daily use.
- Functional without continuous internet connectivity.

Target platforms are Windows and Linux.

The technology stack has not been finalized.

The selected architecture should account for:

- System tray integration.
- Background timers.
- Local persistence.
- Browser launching.
- Notifications.
- Application startup behavior.
- Session recovery.
- Online judge synchronization.
- Cross-platform limitations.
- Resource consumption.

Technical decisions should follow product and UX requirements rather than unnecessarily constrain them.

---

## 27. Out of Scope

The following are not part of the intended initial product:

- Embedded code editor.
- Embedded online judge.
- AI solving assistant.
- AI-generated solutions.
- Social networking.
- Competitive leaderboards.
- Achievement systems.
- Extensive gamification.
- Mandatory cloud accounts.
- Mandatory cloud synchronization.
- Large conventional desktop dashboards.
- Manual solving-phase tracking as a required workflow.

New features should only be introduced when they address a demonstrated user need.

---

## 28. Product Success Criteria

The product is successful when:

- The learner can start daily practice immediately.
- Starting a problem and tracking time requires one clear interaction.
- The learner understands whether tracking is active.
- Acceptance can be recorded quickly.
- Unfinished attempts are preserved naturally.
- Topic-based practice contributes to overall progress.
- The learner can understand curriculum coverage without maintaining a spreadsheet manually.
- Historical practice information remains reliable across sessions.
- The application does not become a distraction during problem solving.
- Routine tracking requires minimal manual work.

Potential product metrics should include interaction cost, time to start a problem, tracking reliability, and consistency of practice.

These should be refined into measurable acceptance criteria during PRD development.

---

## 29. Open Product Questions

The following decisions require further research and design exploration:

1. What is the smallest useful default tray layout?
2. How should the two grid visualizations communicate different types of progress?
3. How should daily sequences handle skipped and deferred problems?
4. Should acceptance automatically prepare the next problem or preserve the completed state until the user moves forward?
5. What is the clearest interaction for an unfinished attempt?
6. How should interrupted sessions be restored?
7. Which online judges support reliable submission synchronization?
8. How should manual acceptance and verified acceptance coexist?
9. How should assisted attempts be represented without misleading the learner?
10. Which performance metrics genuinely support improvement?
11. How should topic progress be distinguished from topic mastery?
12. What information belongs in compact level cards?
13. How should topic navigation work within the expandable tray?
14. How can peripheral timing information be presented on Windows and Linux?
15. Which capabilities are essential for the MVP, and which should be deferred?

These questions are intentionally unresolved.

Do not convert proposed features into finalized requirements without evaluating their value, complexity, and interaction cost.

---

# Instructions to Claude

Act as a senior Product Manager, UX Researcher, Interaction Designer, and Product Engineer.

Use this concept paper as the starting point for product discovery and design.

Your responsibility is not to immediately implement the application or produce a generic dashboard.

Your responsibility is to transform this concept into a coherent, validated product specification and interaction experience.

## Phase 1 — Product analysis

- Analyze the concept critically.
- Identify assumptions, contradictions, and missing requirements.
- Separate confirmed decisions from proposed features.
- Analyze the target user's actual problem-solving workflow.
- Research relevant competitive programming utilities.
- Research comparable tray applications and timer interfaces.
- Investigate calm technology and low-interruption interaction patterns.
- Identify opportunities to reduce manual tracking.
- Challenge features that introduce unnecessary complexity.

Distinguish documented research findings from your own product recommendations.

## Phase 2 — Product definition

Develop:

- Product vision.
- Problem definition.
- User segmentation.
- Jobs to Be Done.
- Core value proposition.
- User journeys.
- Feature architecture.
- Product boundaries.
- MVP definition.
- Prioritized feature backlog.
- Product success metrics.
- Open decisions and risks.

Evaluate each feature according to user value, interaction cost, technical complexity, and reliability.

## Phase 3 — Product Requirements Document

Produce a structured PRD covering:

- Functional requirements.
- Nonfunctional requirements.
- Practice planning.
- Problem lifecycle.
- Attempt lifecycle.
- Submission tracking.
- Timer behavior.
- Session recovery.
- Data relationships.
- Navigation behavior.
- Historical activity.
- Level and topic progress.
- Exceptional scenarios.
- Acceptance criteria.
- MVP and future scope.

Pay particular attention to edge cases and state transitions.

## Phase 4 — UX architecture

Develop the application's information architecture and interaction model.

Define:

- Default tray state.
- Expansion states.
- Component hierarchy.
- Information hierarchy.
- Interaction priorities.
- Contextual actions.
- State-dependent behavior.
- Navigation patterns.
- Error and recovery experiences.

Prioritize the Actions Card before designing the remaining layers.

## Phase 5 — Structural design

Create low-fidelity visual concepts for:

- Actions Card.
- Default collapsed tray.
- Activity and History layer.
- Training Overview layer.
- Level progress.
- Topic progress.
- Practice configuration.
- Unfinished problem management.

Show multiple viable structural alternatives when meaningful trade-offs exist.

Do not introduce a new design system.

Do not prematurely finalize colors, typography, shadows, or decorative styling.

If the Mawaqeet reference files are supplied, inspect their design system and use it as the foundation for subsequent high-fidelity design.

## Phase 6 — Review and refinement

Work incrementally with me.

Present important product and UX decisions for review before treating them as final.

Avoid generating the entire application in a single pass.

Begin with:

1. Your understanding of the product.
2. A critical assessment of the concept.
3. Confirmed decisions.
4. Unvalidated assumptions.
5. Missing requirements.
6. The proposed product discovery process.
7. Your recommended approach to defining the PRD.

Do not begin coding the application.

The goal is to establish a strong product and UX foundation before implementation.