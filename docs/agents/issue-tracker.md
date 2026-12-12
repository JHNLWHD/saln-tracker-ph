# Issue tracker: GitHub

Issues and specs live in this repository's GitHub Issues. Use the `gh` CLI and infer the repository from `git remote`.

## Conventions

- Create, read, comment on, label, and close issues with `gh issue`.
- When a skill says to publish a ticket, create one GitHub issue.
- When a skill says to fetch a ticket, read its complete body, labels, and comments.
- Pull requests are not a triage request surface.
- Use GitHub's native issue dependencies for blocking edges.
- If native dependencies are unavailable, add `Blocked by: #...` to the issue body.
- A ticket is unblocked only when every blocking issue is closed.
