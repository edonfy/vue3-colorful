# Plan 012: Reconcile the release/deploy workflows with the 2026-03-28 spec

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat a9f15a3..HEAD -- .github/workflows/release.yml .github/workflows/deploy-example.yml docs/superpowers/specs/2026-03-28-workflow-rebuild-design.md`
> On mismatch with the excerpts below, STOP.

## Status

- **Priority**: P3
- **Effort**: M
- **Risk**: MED (release pipeline; cannot be fully validated without a real tag run)
- **Depends on**: none (plans/011 touches `.gitignore` near the spec docs — no file overlap, order irrelevant)
- **Category**: dx
- **Planned at**: commit `a9f15a3`, 2026-07-04

## Why this matters

The approved workflow-rebuild spec says the Pages deployment is folded into `release.yml` ("Fold Pages deployment logic into `release.yml`", "`release.yml` deploys the example site from the same tag"). Reality: `deploy-example.yml` still exists standalone, and `release.yml` triggers it via **two near-identical copy-pasted `curl` API-dispatch blocks** — one in the stable-release-sync flow (~line 80-99) and one in the `dispatch-example-deploy` job (~line 234-259). The design doc and CI reality disagree, so neither can be trusted; and the duplicated dispatch logic is a maintenance trap. This plan replaces the API-dispatch mechanism with a `workflow_call` reusable workflow — deploy becomes a real dependent job in both flows, dispatch duplication disappears, and the spec is updated to record the final design.

## Current state

- `.github/workflows/release.yml` — two dispatch sites, both shaped like:

```yaml
- name: Dispatch example deployment workflow
  env:
    DEFAULT_BRANCH: ${{ github.event.repository.default_branch }}
    GH_TOKEN: ${{ github.token }}
    # site 1 also sets RELEASE_TAG / RELEASE_SHA from steps.release.outputs;
    # site 2 uses $GITHUB_REF_NAME / $GITHUB_SHA
  run: |
    PAYLOAD=$(printf '{"ref":"%s","inputs":{"release_tag":"%s","release_sha":"%s"}}' ...)
    curl --fail ... \
      "https://api.github.com/repos/${{ github.repository }}/actions/workflows/deploy-example.yml/dispatches" \
      -d "$PAYLOAD"
```

Site 1 lives in a job that runs on pushes to the default branch (stable-release asset sync; guarded by `if: github.ref == format('refs/heads/{0}', github.event.repository.default_branch)` at line 20). Site 2 is the `dispatch-example-deploy` job with `needs: [verify-tag, publish-npm]` and `if: needs.verify-tag.outputs.is_prerelease != 'true'`, `permissions: actions: write`.

- `.github/workflows/deploy-example.yml` — standalone workflow with `workflow_dispatch` and inputs `release_tag` / `release_sha`; builds the example and deploys to GitHub Pages. **Read this file fully before editing — the excerpt here is intentionally minimal because the executor must work from the live file.**

- `docs/superpowers/specs/2026-03-28-workflow-rebuild-design.md` — the spec whose "File Layout / Remove or Replace" section (~line 254+) says deploy-example is folded into release.yml. This plan updates the spec text (docs edit) to describe the reusable-workflow design instead.

- Both workflows pin pnpm `10.32.1` / node `20.x` — preserve exactly.

## Commands you will need

| Purpose       | Command                                                                                                                                         | Expected on success                                          |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| YAML sanity   | `python3 -c "import yaml; yaml.safe_load(open('.github/workflows/release.yml')); yaml.safe_load(open('.github/workflows/deploy-example.yml'))"` | exit 0                                                       |
| Action lint   | `actionlint` (only if installed — check with `command -v actionlint`)                                                                           | no errors                                                    |
| Example build | `pnpm build:example`                                                                                                                            | exit 0 (proves the build step the workflow runs still works) |

## Scope

**In scope**:

- `.github/workflows/release.yml`
- `.github/workflows/deploy-example.yml`
- `docs/superpowers/specs/2026-03-28-workflow-rebuild-design.md` (update the deploy section to record the implemented design)

**Out of scope**:

- `ci.yml` — plan 007 owns it.
- Any change to the publish/verify-tag/guard logic in `release.yml` — only the two dispatch blocks and job wiring change.
- Pages configuration, environment names, and permissions beyond what the deploy jobs already declare.

## Git workflow

- Branch: `ci/release-deploy-reconcile`
- Conventional commit, e.g. `ci: call example deploy as reusable workflow from release flows`
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Make deploy-example.yml callable

Add `workflow_call` alongside the existing `workflow_dispatch` trigger, with the same two inputs (`release_tag`, `release_sha`, type string, required as the current dispatch inputs are). Keep `workflow_dispatch` so manual runs remain possible. Nothing else in the file changes.

**Verify**: YAML sanity command → exit 0

### Step 2: Replace dispatch site 2 (the tag-release flow)

Replace the whole `dispatch-example-deploy` job's steps-based curl with a reusable-workflow call:

```yaml
deploy-example:
  name: Deploy example
  needs: [verify-tag, publish-npm]
  if: needs.verify-tag.outputs.is_prerelease != 'true'
  permissions:
    contents: read
    pages: write
    id-token: write
  uses: ./.github/workflows/deploy-example.yml
  with:
    release_tag: ${{ github.ref_name }}
    release_sha: ${{ github.sha }}
```

**Important**: a `uses:` job cannot have `steps`, `runs-on`, or `env`. The `permissions` block must be a superset of what `deploy-example.yml`'s jobs request — read that file and mirror its permissions here; the block above is a template, adjust to what the called workflow actually needs (STOP if it needs permissions you can't infer).

### Step 3: Replace dispatch site 1 (the stable-sync flow)

The first dispatch site is a _step_ inside a larger job, so it becomes a separate dependent job in the same workflow file: create a job that `needs:` the sync job, carries the same `if:` guard as the step it replaces (`steps.release.outputs.has_stable_release == 'true'` becomes a job-level condition — you will need the sync job to expose `has_stable_release`, `release_tag`, `release_sha` as job `outputs:` if it doesn't already), and `uses: ./.github/workflows/deploy-example.yml` with the tag/sha from those outputs.

Read the surrounding job carefully first; wire outputs exactly as the existing step consumed them (`steps.release.outputs.release_tag` / `release_sha`).

**Verify**: YAML sanity command → exit 0; `grep -c "deploy-example.yml/dispatches" .github/workflows/release.yml` → 0

### Step 4: Update the spec

In `docs/superpowers/specs/2026-03-28-workflow-rebuild-design.md`, replace the "fold Pages deployment logic into release.yml" prescription with 3-5 sentences recording the implemented design: deploy-example.yml remains a separate file but is invoked as a reusable workflow (`workflow_call`) from both release flows, keeping a single deploy definition while satisfying the spec's real goal (deploy as a dependent part of the release transaction, no API-dispatch decoupling). Date the amendment.

### Step 5: Local gates

**Verify**: YAML sanity → exit 0; `actionlint` if available → clean; `pnpm build:example` → exit 0.

## Test plan

No unit tests can cover Actions wiring. The machine checks are the YAML parses, the zero-grep for the curl dispatch endpoint, and (if available) actionlint. Full validation requires the next real tag release — record that explicitly in your completion report and in the plan status note.

## Done criteria

- [ ] `grep -rn "actions/workflows/deploy-example.yml/dispatches" .github/workflows/` → no matches
- [ ] `grep -n "workflow_call" .github/workflows/deploy-example.yml` → present
- [ ] Both flows in `release.yml` reach deploy via `uses: ./.github/workflows/deploy-example.yml`
- [ ] YAML sanity command exits 0
- [ ] Spec doc updated to describe the reusable-workflow design
- [ ] Only in-scope files modified; `plans/README.md` status row updated (status should be DONE with note "unvalidated until next tag release")

## STOP conditions

Stop and report back if:

- `deploy-example.yml`'s jobs use permissions, environments, or secrets that a `workflow_call` invocation cannot satisfy from `release.yml`'s context.
- The stable-sync job's outputs cannot express `has_stable_release`/tag/sha without restructuring unrelated logic.
- The two dispatch sites turn out to pass **different** input semantics than described (re-read them; they must map cleanly onto the two `workflow_call` inputs).
- Anything requires changing the publish or tag-verification guards.

## Maintenance notes

- The first post-merge tag release is the real test: watch that the Pages deploy job runs as part of `release.yml`'s run graph (not as a separately-triggered workflow run).
- The `workflow_dispatch` trigger on deploy-example.yml is kept deliberately for manual redeploys — don't remove it in future cleanups.
- If a third flow ever needs the deploy, call the reusable workflow; never reintroduce the curl dispatch.
