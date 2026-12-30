---
description: Revisa o último commit contra boas práticas e documentação do projeto
agent: build
subtask: true
---

Review the latest commit changes in this project.

## Instructions

1. Run `!git log --oneline -1` and `!git diff HEAD~1..HEAD` to inspect the last commit
2. If no prior commit exists, run `!git diff --cached` to review staged changes instead
3. Review against the following criteria:

   ### Architecture and requirements
   - Look for documentation in docs/ for architecture context and requirements
   - Check if the changes align with documented patterns
   - Verify non-functional requirements are respected

   ### Code quality
   - Proper error handling
   - Security best practices
   - Naming conventions match the project

   ### Framework best practices
   - Load the `dotnet-backend-patterns` skill for .NET projects
   - Use the `mslearn` MCP server to verify Microsoft API usage if needed

4. Provide a structured summary:

   ```
   ## Review: <commit hash/message>

   ### ✅ Done well
   ### ⚠️ Needs attention
   ### ❌ Issues
   ```

5. Do NOT modify any files — read-only review
