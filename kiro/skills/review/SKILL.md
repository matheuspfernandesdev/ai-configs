---
name: review
description: Reviews the latest commit against the project's best practices and documentation. Read-only.
---

Review the latest commit changes in this project.

## Instructions

1. Run `git log --oneline -1` and `git diff HEAD~1..HEAD` (with your shell tool) to inspect the last commit.
2. If no prior commit exists, run `git diff --cached` to review staged changes instead.
3. Review against the following criteria:

   ### Architecture and requirements
   - Look for documentation in `docs/` for architecture context and requirements.
   - Check if the changes align with documented patterns.
   - Verify non-functional requirements are respected.

   ### Code quality
   - Proper error handling
   - Security best practices
   - Naming conventions match the project

   ### Framework best practices
   - Adapt to whatever stack the changed files use (.NET, JavaScript, SQL, etc.).

4. Provide a structured summary:

   ```
   ## Review: <commit hash/message>

   ### ✅ Done well
   ### ⚠️ Needs attention
   ### ❌ Issues
   ```

5. Do NOT modify any files — read-only review.

Optional argument: `$ARGUMENTS` (e.g. a specific commit hash or focus area).
