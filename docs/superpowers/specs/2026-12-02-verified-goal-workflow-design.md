# Verified goal workflow — Windows fork

## Intent
The user wants one goal to drive work through planning, implementation, diagnosis, tests, review and recovery without repeated routine prompts. Keep the existing Goal mode, review, plan and continuation owners; do not add a parallel scheduler or alter approvals, permission checks, browser custody or OS protections.

## Selected approach
Embed a concise, original Superpowers-inspired method into the existing fixed Core instructions and offline Goal marker guidance, and expose a matching optional recommended skill. This avoids downloading or auto-installing third-party code, importing another agent runtime, or requiring a new API. The full upstream Superpowers package is not bundled by this change.

## Acceptance
- Default Core instructions and custom chat styles preserve the workflow contract and the live permissions boundary.
- Offline Goal guidance requires evidence before completion and leaves required approvals or blocked work paused via the existing missing-marker protocol.
- Recommended skill can be installed and removed through the normal Skills library; never installed automatically.
- Existing Goal/Loop state, cancellation, reviewer, checkpoints, and permission gates are unchanged.
- Windows CI and a real authorized Goal session must be verified before release.
