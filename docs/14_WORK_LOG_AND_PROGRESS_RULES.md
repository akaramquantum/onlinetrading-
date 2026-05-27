# 14 — Work Log and Progress Rules

## Purpose

Prevent drift, fake progress, and undocumented changes.

Claude/Cursor must update work logs after every implementation task.

## Work Log File

Create and maintain:

```text
/project_progress.md
```

## Required Entry Format

```markdown
## YYYY-MM-DD HH:mm — Task Title

### Request
User requested:

### Files Read
- file 1
- file 2

### Files Changed
- file 1
- file 2

### What Was Implemented
- item
- item

### Tests Run
- command
- result

### Evidence Created
- path

### Not Run
- test not run
- reason

### Risks / Notes
- note

### Next Step
- next
```

## Rules

- Do not write “done” unless tests/evidence exist.
- Do not claim frontend connected if it uses static mock data.
- Do not remove existing features without explicit instruction.
- Do not change architecture silently.
- Do not change tech stack silently.
- Do not skip tenant guards.
- Do not skip audit logging.
- Do not hide failed tests.
- Do not invent source integrations.
- Do not fake scraper results.
- Do not fake AI results.

## Before Each Task

Claude must:

1. Read `CLAUDE.md`.
2. Read the related architecture file.
3. Check current project structure.
4. Check existing implementation.
5. Plan changes.
6. Implement.
7. Test.
8. Update work log.

## Progress Status Values

Use only:

- NOT_STARTED
- IN_PROGRESS
- BLOCKED
- IMPLEMENTED_NOT_TESTED
- TESTED_PASS
- TESTED_FAIL
- NEEDS_REVIEW

## Feature Tracking Table

Maintain a table:

```markdown
| Feature | Status | Backend | Frontend | Workers | Tests | Evidence | Notes |
|---|---|---|---|---|---|---|---|
```

## Evidence Required

Each completed feature must link to:

- Commit hash if available.
- Test logs.
- Screenshots if UI.
- API response samples.
- Worker run logs if background job.
- Audit record samples.

## Blocking Issues

If blocked:

- State the exact blocker.
- Do not guess.
- Provide next action.
- Do not mark as done.

## Source-of-Truth

These MD files are the source of truth:

- `CLAUDE.md`
- `00_MASTER_IMPLEMENTATION_PLAN.md`
- `01_TARGET_ARCHITECTURE.md`
- Specific module MD file.
- `project_progress.md`

If code conflicts with docs, update docs or code intentionally with explanation.
