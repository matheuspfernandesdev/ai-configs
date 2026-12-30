---
name: implement-rf
description: Implements a single RF from the project's PRD, commits locally and triggers the automatic review of the last commit via the rf-reviewer subagent.
---

You are implementing **$ARGUMENTS** from the project's PRD.

> Best run under the `implementer` agent (switch with `/agent implementer`),
> which has the `subagent` tool and the `rf-reviewer` agent pre-authorized.
> Subagent delegation uses the **subagent tool** (Kiro equivalent of
> opencode's Task tool).

## Auto-discovered documentation

Before starting, list the Markdown files under `docs/` (use your file-search
tools) so you know which documents exist for architecture context.

## Instructions

1. Read `docs/prd.md` to understand the requirement in detail.
2. Read any other documentation files found in `docs/` for architecture context.
3. Study the project's existing codebase to understand conventions.
4. Implement the requirement following the project's architecture and patterns.
5. Mark the RF and related tasks with `[x]` in the PRD.
6. Validate the project builds (resolve the build command from the project —
   e.g. `dotnet build`, `npm run build`, `make build`).
7. Commit the implementation locally:
   - `git add` the files changed/created for this RF (including the PRD update)
   - `git commit -m "Implement <RF-ID>: <title from PRD>" -m "<brief summary of the changes>"`
8. Invoke the `rf-reviewer` subagent (subagent tool) and instruct it to review
   the last commit.
9. Report to the user: implementation commit hash, review findings and commit hashes.

## Generic constraints

- Follow the project's existing patterns and conventions (naming, architecture, error handling).
- Respect any non-functional requirements defined in the PRD.
- Never expose technical error details in the UI.
- For .NET projects: respect the target framework (check .csproj files).
- Do NOT install packages/dependencies without asking.
- NEVER run `git push` — the user pushes manually.

## Per-project overrides

Each project may ship its own `.kiro/skills/implement-rf/SKILL.md` (workspace
scope takes precedence over this global one) with explicit doc references, an
RF-to-task mapping, and project-specific constraints. Check for a workspace
version before applying project-specific rules.
