@AGENTS.md

## Claude Code

- Planning conversations write proposals in two parts (public design, private context), as described in docs/PRIVACY_RULES.md. They don't implement. Implementation happens in a separate conversation.
- A hook runs the guard before every file write. If it refuses a write, fix the content; don't work around the hook.
- Ask before committing.
