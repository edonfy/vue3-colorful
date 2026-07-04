# Plan 011: Resolve the .gitignore contradiction over tracked design specs

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat a9f15a3..HEAD -- .gitignore eslint.config.js`
> On mismatch with the excerpts below, STOP.

## Status

- **Priority**: P3
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: dx
- **Planned at**: commit `a9f15a3`, 2026-07-04

## Why this matters

`.gitignore` lists `docs/superpowers/`, yet the two design specs the project treats as source-of-truth live there and ARE tracked (git honors tracked files over ignore rules, so they survive — but any **new** spec added to that directory will be silently untracked and lost from the repo). The intent is evidently "specs are shared" (they're committed, referenced by plans and commit messages); the ignore rule contradicts it and sets a trap.

## Current state

- `.gitignore` (tail section, verbatim):

```
.worktrees
docs/superpowers/
.superpowers/
.claude/
.gstack/
```

- Tracked files under the ignored path (`git ls-files docs/superpowers`):

```
docs/superpowers/specs/2026-03-28-workflow-rebuild-design.md
docs/superpowers/specs/2026-03-30-color-picker-visual-redesign-design.md
```

- `eslint.config.js` has an ignores entry covering `docs/superpowers/**` (lint-ignoring markdown-adjacent content is fine and stays).
- Git history context: `d907991 chore: ignore local superpowers outputs` introduced the rule to hide _local working outputs_, then specs were deliberately committed there anyway (`71a3e17 docs: add color picker redesign spec`). The specs subdirectory is the shared part; other `docs/superpowers/` content (if any appears locally) is the local part.

## Commands you will need

| Purpose       | Command                                              | Expected on success |
| ------------- | ---------------------------------------------------- | ------------------- |
| Check ignore  | `git check-ignore -v docs/superpowers/specs/test.md` | see Steps           |
| Tracked files | `git ls-files docs/superpowers`                      | 2 spec files        |
| Status clean  | `git status --porcelain`                             | only intended edits |

## Scope

**In scope**:

- `.gitignore` (one-line change)

**Out of scope**:

- `docs/colorful.pen` — deliberately committed design file (moved there by `0350045`); leave it.
- Untracking the spec files — they are shared source-of-truth; never `git rm` them.
- `.claude/`, `.gstack/`, `.superpowers/`, `.worktrees` rules — local-only dirs, correctly ignored.
- `eslint.config.js` — its ignore of `docs/superpowers/**` is about linting, not tracking; leave it.

## Git workflow

- Branch: `chore/gitignore-spec-tracking`
- Conventional commit, e.g. `chore: allow tracking docs/superpowers/specs`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Carve out the specs subdirectory

Replace the blanket rule with an exception for specs. In `.gitignore`, change:

```
docs/superpowers/
```

to:

```
docs/superpowers/*
!docs/superpowers/specs/
```

(The `/*` + `!` re-include pattern is required — git cannot re-include a file whose parent directory is excluded by a trailing-slash rule.)

**Verify**:

- `git check-ignore docs/superpowers/specs/anything.md; echo "exit=$?"` → `exit=1` (NOT ignored)
- `git check-ignore -q docs/superpowers/local-scratch.txt; echo "exit=$?"` → `exit=0` (still ignored)

### Step 2: Confirm nothing new appears staged unintentionally

**Verify**: `git status --porcelain` → shows only `.gitignore` modified (plus `plans/`). If untracked files under `docs/superpowers/specs/` appear, list them in your report — they are specs that were being silently lost, which is exactly the trap this fixes; do NOT add them yourself, just report.

## Test plan

No unit tests apply. The two `git check-ignore` probes in step 1 are the machine checks.

## Done criteria

- [ ] `git check-ignore docs/superpowers/specs/x.md` exits 1 (specs trackable)
- [ ] `git check-ignore -q docs/superpowers/other.txt` exits 0 (rest still ignored)
- [ ] `git ls-files docs/superpowers` still lists both spec files
- [ ] Only `.gitignore` (and `plans/README.md`) modified
- [ ] `plans/README.md` status row updated

## STOP conditions

Stop and report back if:

- The `.gitignore` tail no longer matches the excerpt (drift).
- Untracked files under `docs/superpowers/` outside `specs/` look like they were _meant_ to be shared (e.g. more design docs) — that's a policy question for the maintainer.

## Maintenance notes

- New specs in `docs/superpowers/specs/` are now trackable; other superpowers outputs stay local — that split matches observed usage. Revisit if the tool's output layout changes.
