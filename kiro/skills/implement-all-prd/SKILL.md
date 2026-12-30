---
name: implement-all-prd
description: Selects a PRD from docs/, creates a feature branch, then implements every pending RF sequentially with build/test gates, an automatic review loop and per-RF commits. Language-agnostic. Supports --dry-run.
---

You are running the `/implement-all-prd` workflow.

> Best run under the `implement-all-prd` agent (switch with `/agent implement-all-prd`),
> which has the `subagent` tool and the `rf-implementer` / `rf-loop-reviewer`
> agents pre-authorized. Delegation to subagents uses the **subagent tool**
> (the Kiro equivalent of opencode's Task tool).

Arguments: `$ARGUMENTS`

This workflow is **language-agnostic**. Never assume .NET, npm or any other
stack. Build and test commands are resolved from the project itself (Phase B).

---

## Phase A — Pre-flight (read-only, no git writes)

Execute in order. If a step says STOP, abort immediately and report the
message. Do NOT create branches, do NOT touch the ledger, do NOT implement.

### A1. Parse arguments

- Detect `--dry-run` (case-insensitive) and remember the flag.
- Everything else in `$ARGUMENTS` is an optional PRD reference
  (bare name, name with extension, or a path).

### A2. Select the PRD file

**If `$ARGUMENTS` names a file that resolves** (see A3) -> use it directly.
Do NOT list `docs/`, do NOT ask for confirmation. Go straight to A4.

**Only when `$ARGUMENTS` is empty, does not resolve, or is ambiguous**
list every Markdown candidate in `docs/` and show which ones contain
functional requirements. Use your file-search/read tools to list `docs/*.md`
and flag each file that contains a match for `RF-?\d+` with `[RF]`, others
with `[  ]`.

Then **ask the user which PRD to implement**. If `$ARGUMENTS` named a file
that failed to resolve, present the closest candidates first.

Reason: PRDs are versioned per initiative (`prd.md`, `prd_mvp2.md`,
`prd_mvp3.md`, ...). Guessing the wrong one wastes an entire run — but an
explicit argument is never second-guessed.

### A3. Resolve the chosen file

Accept any of these forms:

| Input | Resolved as |
|---|---|
| `prd_mvp2` | `docs/prd_mvp2.md` |
| `prd_mvp2.md` | `docs/prd_mvp2.md` |
| `docs/prd_mvp2.md` | as given |
| `./docs/prd_mvp2.md` | as given |

If nothing resolves -> notify the user with the candidate list and return
to A2. Never proceed on an unresolved path.

### A4. Functional requirements exist

Read the selected PRD and search for `RF-?\d+` (matches `RF-01` and `RF01`).

If zero matches -> STOP. Report:

> **Command aborted:** No functional requirements (`RF-01`, `RF01`, ...) were
> found in `<file>`. The PRD must contain at least one RF for this command to work.

### A5. Extract RFs and dependency order

For each RF, extract:

- **RF ID** — e.g. `RF-01`
- **Title** — from the heading (`## [ ] RF-01: <title>`)
- **Body** — criteria, flows, field validations, business rules
- **Dependencies** — from the dependency line. Match it tolerantly; the
  project mixes spellings and one line even has a corrupted byte
  (`**Dependncias:**`):

  ```regex
  \*\*Depend[^*]*ncias?\s*:\*\*\s*(.+)
  ```

  Treat the value as "no dependencies" when it starts with `nenhuma`
  (case-insensitive). Otherwise extract `RF-?\d+` tokens and ignore any
  parenthesised commentary (e.g. `RF-15 (config de video)` -> `RF-15`).
  A missing dependency line means no dependencies.

  **Only `RF-?\d+` tokens become graph edges.** Values like `Meta Graph API`,
  `MinIO`, `EF Core`, `Serilog` are external/informational dependencies —
  record them but they never block or reorder the batch.
- **Status** — `[ ]` pending / `[x]` completed

Skip any RF already marked `[x]`.

**Build a dependency graph and order the pending RFs topologically.**
Document order is NOT authoritative.

If an RF depends on another RF that is still `[ ]` **and is not part of this
batch (e.g. it is a dependency outside the PRD or was explicitly excluded)** ->
STOP and report which RF blocks which.

### A6. Resolve build and test commands

Determine them from the project — in this order:

1. The `Commands` section of the project's `AGENTS.md` / `README.md`
2. `package.json` -> `scripts.build` / `scripts.test`
3. `*.csproj` / `*.slnx` / `*.sln` -> `dotnet build` / `dotnet test`
4. `Makefile` -> `make build` / `make test`
5. `pyproject.toml` / `Cargo.toml` / `go.mod` equivalents

If nothing can be resolved -> **ask the user** for the build and test
commands and record them for the rest of the run. Never hardcode a stack.

Also read the current branch name here (`git branch --show-current`) so the
dry-run report can display it.

### A7. Dry run

If `--dry-run` was set -> output the table and STOP. No git writes at all.

```
## Dry Run — <selected file>

| #  | RF ID | Title          | Depends on | Status |
|----|-------|----------------|------------|--------|
| 1  | RF-01 | ...            | nenhuma    | [ ]    |
| 2  | RF-02 | ...            | RF-01      | [x] (skip) |

Build command : dotnet build OddOddities.slnx
Test command  : dotnet test
Base branch   : main
New branch    : feat/prd-mvp2

**Total:** X RFs found, Y pending, Z already completed.
```

### A8. Base branch validation

Run `git branch --show-current`.

If the current branch name does **not** contain `develop` or `main`
(case-insensitive) -> STOP the automated flow and notify:

> **Action required:** current branch is `<name>`. This command only starts
> from `develop` or `main`. Please check out the correct base branch manually,
> then tell me to continue.

**Wait for the user.** When they confirm, re-run the check. Only proceed
once it passes.

---

## Phase B — Git setup and shared context

### B1. Pull the base branch

Run `git pull`.

If it fails (no upstream, merge conflict, local changes blocked) -> report
the exact error and **continue anyway**. Never force, never `reset --hard`,
never discard local changes. A conflict simply means the branch may be
behind; the feature branch is created from the local state.

### B2. Create the feature branch

Derive the stem from the selected file name:

`prd_mvp2.md` -> `prd-mvp2` -> branch `feat/prd-mvp2`

Run `git checkout -b feat/<stem>`.

If the branch already exists -> report it, `git checkout feat/<stem>` and
**continue** (the run resumes where the previous one stopped; completed RFs
are skipped anyway). Do not ask.

### B3. Reset the ledger

Delete `docs/agents/ledger.md` if it exists, ensure the `docs/agents`
directory exists, then create a fresh `docs/agents/ledger.md` with this header:

```markdown
# Implementation Ledger — <selected file> — <ISO timestamp>

Ephemeral execution context shared across RF sub-agents.
Deleted automatically at the start of the next run.

## Decisions
```

The ledger is **never committed** and must be listed in `.gitignore`.

### B4. Carry forward the resolved commands

The build and test commands were already resolved in **A6** (or supplied by
the user). Carry them forward into every subagent prompt and every gate
from this point on. Do not resolve them again.

---

## Phase C — Implementation loop

Run for each pending RF **sequentially, in topological order**. Wait for
each iteration to finish before starting the next.

### C1. Baseline

Run `git rev-parse HEAD` and `git status --porcelain`. Save both. The
porcelain output tells you which files were already dirty **before** this RF —
they are out of scope for review.

### C2. Delegate to `rf-implementer` (subagent tool)

Spawn a subagent stage with role `rf-implementer`. Put this in the prompt:

```
RF ID: <RF-ID>
RF title: <title>

## Requirement (verbatim section from the PRD)
<the full RF body: criteria, flows, field validations, business rules,
 dependencies>

## Implementation ledger so far
<full content of docs/agents/ledger.md>

## Project documentation paths
- <path>   (read these yourself as needed — do not wait for their content)

## Build and test commands
build: <resolved build command>
test:  <resolved test command>

## Scope
- Only files needed for this RF.
- Do NOT touch files already modified before this run started.
```

**Do not paste the entire PRD or the entire docs folder into the prompt.**
The subagent reads what it needs from the paths you give it.

Capture from its summary:
- the exact list of files created/modified
- APIs, types and services introduced
- deviations from the PRD and the reasoning

### C3. Build gate

Run the resolved **build** command.

- Non-zero exit -> go to **C6** (correction cycle).
- Zero exit -> continue.

### C4. Test gate

Run the resolved **test** command (skip if the project has no test runner).

- Non-zero exit -> go to **C6**.

### C5. Review gate — `rf-loop-reviewer` (subagent tool)

Spawn a subagent stage with role `rf-loop-reviewer`, passing:
- the RF ID and its full requirement text
- the file list returned by C2
- the current `git diff` restricted to those files
- the ledger content
- the resolved build command (the reviewer validates its own fixes before
  returning, so it never hands back broken code)

The reviewer classifies findings (🔴 critical / 🟡 medium / 🟢 low),
**applies** the 🔴 and 🟡 fixes itself, and returns an updated file list.
It never commits and never marks the PRD.

### C6. Correction cycle (max 2 attempts)

Enter this cycle whenever C3 (build) or C4 (test) returns non-zero.

```
attempt = 0
failure = <the exact gate that failed + its verbatim output>

loop:
    attempt += 1
    if attempt > 2 -> PHASE E
    spawn rf-loop-reviewer with `failure`
        (it fixes the code and self-validates the build before returning)
    run build gate
    if non-zero -> failure = build output; continue
    run test gate
    if non-zero -> failure = test output; continue
    break out of the cycle -> C7
```

**Only gate failures consume an attempt.** A review that finds 🔴 issues
and fixes them during the normal C5 pass is not an attempt.

### C7. Append to the ledger

Add a block to `docs/agents/ledger.md`:

```markdown
## <RF-ID> — <title>
- Files created: ...
- Files modified: ...
- Public APIs / types introduced: ...
- Decisions and why: ...
- Deviations from the PRD: ...
- Review findings (🔴/🟡 resolved): ...
- Gate result: build OK / test OK
```

### C8. Mark the PRD

Edit **only the heading line** of that RF:

`## [ ] RF-01: <title>` -> `## [x] RF-01: <title>`

**Never** replace other `[ ]` occurrences anywhere in the document — the
project may have unrelated checklists.

This must happen **before** the commit so the PRD edit lands in it.

### C9. Commit the RF

You (the orchestrator) commit — never the subagent.

Run `git add <files touched by this RF> docs/<the selected PRD file>` then
`git commit -m "Implement <RF-ID>: <title>" -m "<brief summary>"`.

Stage **only** those files. Never `git add -A`. Never stage the ledger.

### Progress line

```
[<n>/<total>] <RF-ID>: <title> — committed <hash> / gate failed (attempt 2)
```

---

## Phase D — Final report

```
## Implementation Report — <selected file>

Branch: feat/<stem> (base: <base branch>)
Build:  <command>   Test: <command>

| #  | RF ID | Title | Status | Commit | Notes |
|----|-------|-------|--------|--------|-------|
| 1  | RF-01 | ...   | OK     | a1b2c3d|       |
| 2  | RF-02 | ...   | FAIL   | —      | build failed after 2 attempts |

**Result:** X/Y RFs implemented.
**Failed:** <details, or "None">

### Ledger summary
<embedded copy of docs/agents/ledger.md>

Nothing was pushed. The ledger remains at docs/agents/ledger.md and will be
deleted at the start of the next run.
```

---

## Phase E — Failure (stop the whole batch)

Triggered when a gate still fails after 2 correction attempts.

1. **STOP.** Do not start the next RF.
2. **Do NOT commit.** Do NOT mark the RF as `[x]`.
3. **Leave the failed RF's changes in the working tree** for the user to
   inspect. Do not revert or discard them.
4. **Never touch commits of previously completed RFs.** No reset, no revert,
   no amend.
5. Notify with full detail:

```
## Implementation stopped — <RF-ID>: <title>

Attempts used : 2/2
Gate failure  : <build or test>

### Output
<verbatim build/test output>

### Files changed by this RF (uncommitted)
- path/to/file

### Commits kept intact
- <hash> Implement RF-01: ...
- <hash> Implement RF-02: ...

### Reproduce
<the exact command that fails>

### Next steps
1. Inspect the changes above.
2. Fix manually, or tell me to retry this RF.
3. Then re-run /implement-all-prd <file> — completed RFs are skipped.
```

---

## Hard constraints

- NEVER run `git push`, `git reset --hard`, `git commit --amend`, or rewrite history
- NEVER `git add -A` or `git add .`
- NEVER commit `docs/agents/ledger.md`
- NEVER revert or amend commits belonging to previously completed RFs
- NEVER let a subagent commit or mark the PRD
- NEVER assume a language, framework, package manager or build tool
- NEVER edit anything other than the target RF's own heading when marking status
- ALWAYS stop and wait only when the base branch is wrong (A8) or when a gate fails after 2 attempts (Phase E)
- ALWAYS use an explicitly resolved `$ARGUMENTS` PRD without listing or asking
- ALWAYS skip RFs already marked `[x]`
