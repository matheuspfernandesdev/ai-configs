---
description: Implementa um RF do PRD, faz commit local e dispara a revisão automática do último commit
agent: implementer
subtask: true
---

You are implementing **$ARGUMENTS** from the project's PRD.

## Auto-discovered documentation

!`Get-ChildItem -Path "docs" -Recurse -Filter "*.md" -ErrorAction SilentlyContinue | ForEach-Object { "  - docs/$($_.Name)" }`

## Instructions

1. Load the `dotnet-backend-patterns` skill
2. Read @docs/prd.md to understand the requirement in detail
3. Read any other documentation files found in docs/ for architecture context
4. Study the project's existing codebase to understand conventions
5. Implement the requirement following the project's architecture and patterns
6. Mark the RF and related tasks with `[x]` in the PRD
7. Validate the project builds (`dotnet build` or the project's build command)
8. Commit the implementation locally:
   - `git add` the files changed/created for this RF (including the PRD update)
   - `git commit -m "Implement <RF-ID>: <title from PRD>" -m "<brief summary of the changes>"`
9. Invoke the `rf-reviewer` subagent via the Task tool and instruct it to review the last commit
10. Report to the user: implementation commit hash, review findings and commit hashes

## Generic constraints

- Follow the project's existing patterns and conventions (naming, architecture, error handling)
- Respect any non-functional requirements defined in the PRD
- Use the `mslearn` MCP server for Microsoft/.NET API research when needed
- Never expose technical error details in the UI
- For .NET projects: respect the target framework (check .csproj files)
- Do NOT install NuGet packages without asking
- NEVER run `git push` — the user pushes manually

## Per-project setup notes

Each project may have a project-specific `.opencode/commands/implement-rf.md` with:
- Explicit doc file references
- RF to Task mapping
- Project-specific constraints

Check if `.opencode/commands/implement-rf.md` exists in the project for overrides.
