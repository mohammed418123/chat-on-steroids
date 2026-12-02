# Verified goal workflow implementation plan

Base: b05044e559a3c04962f5e97fe8fd4597c81fe6e7

1. Add tests for workflow text in default/custom Core instructions and the removable skill's import. Add compact workflow to the existing instruction section; preserve permissions and tool routing.
2. Strengthen offline marker guidance (no protocol or runtime change). Review goal template logic and the existing review/plan ownership boundary.
3. Add optional recommended skill through the existing validated library import.
4. Verify with `npx vitest run test/coding-instructions.test.ts test/recommended-skills.test.ts test/goal.test.ts`, then Windows CI. Test a real Goal session with a harmless local project and cancellation before shipping.

## Checkpoint
Source changes and tests authored; CI and real-session verification remain required. No new runtime or third-party installation. No independent subagent review performed in this connector session.
