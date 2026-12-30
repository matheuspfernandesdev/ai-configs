---
name: create-worktree
description: Create a git worktree from a base branch and open kiro-cli on it.
---

You are helping create a git worktree from the current repository.

INTERPRETATION OF $ARGUMENTS:
- If "$ARGUMENTS" is empty -> ask the user for the new branch name.
- If it looks like "branch [base]" (1-2 clean tokens, e.g. "refactor/x develop") -> use as <branch> and optional <base> (default: develop).
- Otherwise treat it as a natural-language instruction (e.g. "Crie a branch refactor/dashboard a partir da develop") -> extract the branch name and base branch from it.
- If the branch name or base branch is ambiguous or missing -> ASK the user before proceeding.

THEN EXECUTE (with your shell tool):
1. Get the repo root: `git rev-parse --show-toplevel` and its folder name (e.g. "sgae-web").
2. Sanitize the branch name for the folder: replace "/" with "-" (e.g. refactor/dashboard -> refactor-dashboard).
3. Validate the base branch exists locally or on origin. If it only exists on origin, say so and fetch it.
4. Fetch the base branch from origin BEFORE creating: `git fetch origin <base>`.
5. Create the adjacent worktree folder named "<repo-folder>-<sanitized-branch>" (same parent as the repo root), branching from the FETCHED base with NO tracking to the base branch:
   `git worktree add <parent>/<repo-folder>-<sanitized-branch> -b <branch> --no-track origin/<base>`
   Important: `--no-track` ensures the new branch does NOT have `origin/<base>` as upstream. Without it, commits/pushes from the worktree would go to the base branch (e.g. develop) instead of the new branch.
6. Inside the new worktree, push it to origin and set the correct upstream:
   `git -C "<worktree-path>" push -u origin <branch>`
   This makes Git push to `origin/<branch>`, not to `origin/<base>`.
7. Verify isolation:
   `git -C "<worktree-path>" status -sb`
   Expected output: `## <branch>...origin/<branch>` (NOT `origin/<base>`).
8. Confirm with `git worktree list` and show the new path.
9. Open kiro-cli in that folder in a NEW PowerShell window (already in the worktree folder):
   `Start-Process powershell -WorkingDirectory "<path>" -ArgumentList "-NoExit","-Command","kiro-cli"`

RULES:
- Never modify the current working tree or commit anything in it.
- If the worktree folder or branch already exists, stop and tell the user.
- Do not create the worktree inside the current repo folder.
- The new branch must NEVER track the base branch. Always use `--no-track` and then `push -u origin <branch>`.
- All final messages to the user in pt-BR.
