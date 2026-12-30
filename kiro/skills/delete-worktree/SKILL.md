---
name: delete-worktree
description: Remove a git worktree (folder) and its branch. Asks for confirmation before destructive actions.
---

You are helping remove a git worktree from the current repository.

INTERPRETATION OF $ARGUMENTS:
- If "$ARGUMENTS" is empty -> list existing worktrees and ask the user which one to delete.
- If it looks like a branch name (e.g. "refactor/dashboard") -> find the worktree with that branch.
- Otherwise treat it as natural language and extract the branch or folder path.
- If ambiguous -> ASK the user before proceeding.

THEN EXECUTE (with your shell tool):
1. Run `git worktree list` and identify the target worktree (path + branch).
2. Determine the MAIN worktree path. It is usually the repo root containing the `.git` directory, not the linked worktree. If the current folder is a linked worktree, run all following git commands from the main worktree to avoid removing the active cwd.
3. If the target is the MAIN worktree -> STOP and warn the user.
4. Show the user exactly what will be removed (path and branch) and ASK for confirmation.
   Make clear that ONLY the worktree folder and its associated branch will be removed; the original base branch (e.g. develop) will NOT be touched.
5. On confirmation, run from the MAIN worktree:
   `git worktree remove <path> --force`
6. If the command above fails because files are locked (common on Windows when Visual Studio is open):
   - Inform the user that the worktree was unregistered by Git but the folder could not be fully deleted.
   - Try `Remove-Item -Recurse -Force -LiteralPath "<path>"` to remove leftover files.
   - If it still fails due to file locks, ask the user to close Visual Studio / any process locking `<path>\src\.vs\...` and then retry.
   - Run `git worktree prune` if needed to clean stale worktree metadata.
7. Delete only the branch associated with the worktree (NEVER the base branch):
   `git branch -D <branch>`
   Skip this step only if <branch> is the current/main branch or still checked out in another worktree.
8. Confirm with `git worktree list` and `git branch --list <branch>`.

RULES:
- Never modify the current working tree or commit anything.
- Never delete the main worktree.
- Always ask for confirmation before destructive actions.
- Always execute removal from the main worktree, never from inside the worktree being deleted.
- Only delete the branch that belongs to the worktree; never delete the base branch it was created from.
- Do NOT delete the remote branch (`origin/<branch>`) unless the user explicitly asks.
- All final messages to the user in pt-BR.
