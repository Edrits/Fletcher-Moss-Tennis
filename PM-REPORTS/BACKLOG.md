# PM backlog

Standing record of open issues on the site. Maintained by the `/pm` skill. IDs are never reused.

Status values: `open`, `planned`, `done`, `parked`. A `parked` item carries its reason so a later sweep does not reopen a decision already made.

| ID | Opened | Severity | Status | Title | Last seen | Report |
|---|---|---|---|---|---|---|
| FM-029 | 2026-09-06 | low | parked | League and pairings back-to-top controls never appear; native scrolling works, revisit with navigation changes | 2026-09-06 | [sweep](2026-09-06-sweep.md) |
| FM-028 | 2026-09-06 | medium | open | Pairings substitute text has 4.00:1 contrast; sign-up correction not propagated | 2026-09-06 | [sweep](2026-09-06-sweep.md) |
| FM-027 | 2026-09-06 | medium | open | Failed noticeboard and pairings reads masquerade as genuinely empty content | 2026-09-06 | [sweep](2026-09-06-sweep.md) |
| FM-026 | 2026-09-06 | medium | open | Keyboard users cannot reach pairings player rename and swap actions | 2026-09-06 | [sweep](2026-09-06-sweep.md) |
| FM-025 | 2026-09-06 | low | open | Saturday structured hours close at 1:00 PM instead of the displayed 2:00 PM | 2026-09-06 | [sweep](2026-09-06-sweep.md) |
| FM-024 | 2026-09-06 | medium | open | Agreed WhatsApp click measurement absent from site source; deployment instrumentation unverified | 2026-09-06 | [sweep](2026-09-06-sweep.md) |
| FM-023 | 2026-09-06 | medium | open | WhatsApp joining links quote £5 on sign-up and £10 elsewhere | 2026-09-06 | [sweep](2026-09-06-sweep.md) |
| FM-022 | 2026-09-06 | high | done | Session transition races fixed locally; deployment pending | 2026-09-08 | [implementation](2026-09-08-high-priority-fixes.md) |
| FM-021 | 2026-09-06 | medium | planned | Stale Undo uses an array index and can delete the wrong league match | 2026-09-06 | [sweep](2026-09-06-sweep.md) |
| FM-020 | 2026-09-06 | medium | planned | Sign-up admin unlock retains no credential when browser storage is blocked | 2026-09-06 | [sweep](2026-09-06-sweep.md) |
| FM-019 | 2026-09-06 | high | done | Blocked-storage pairings load fixed locally; deployment pending | 2026-09-08 | [implementation](2026-09-08-high-priority-fixes.md) |
| FM-018 | 2026-09-06 | high | done | Duplicate pairings identities rejected locally; deployment pending | 2026-09-08 | [implementation](2026-09-08-high-priority-fixes.md) |
| FM-017 | 2026-09-06 | high | planned | Replaying public league results creates duplicate matches and inflates standings | 2026-09-06 | [sweep](2026-09-06-sweep.md) |
| FM-016 | 2026-08-11 | low | open | Initial sign-up GET failures discard error detail; stuck labels and closed-state branch now fixed | 2026-09-06 | [sweep](2026-09-06-sweep.md) |
| FM-015 | 2026-08-11 | low | parked | Homoglyph names defeat clash detection (needs a deliberate attacker, not a real member) | 2026-08-11 | [sweep](2026-08-11-sweep.md) |
| FM-014 | 2026-08-11 | low | open | First names published verbatim and archived permanently to the public repo | 2026-08-11 | [sweep](2026-08-11-sweep.md) |
| FM-013 | 2026-08-11 | medium | done | Overlapping refreshes could overwrite newer state; fixed by f86c348, verified 2026-09-06 | 2026-09-06 | [sweep](2026-09-06-sweep.md) |
| FM-012 | 2026-08-11 | medium | open | Failed archive blocks open/reset; newer force flag rebuilds same date but does not bypass archiving | 2026-09-06 | [sweep](2026-09-06-sweep.md) |
| FM-011 | 2026-08-11 | medium | done | Default opening time used server zone; fixed by d9ce1db, verified 2026-09-06 | 2026-09-06 | [sweep](2026-09-06-sweep.md) |
| FM-010 | 2026-08-11 | medium | done | Admin password check was an unlimited-rate oracle | 2026-08-11 | [sweep](2026-08-11-sweep.md) |
| FM-009 | 2026-08-11 | medium | done | Polling could exhaust the Upstash daily command allowance | 2026-08-11 | [sweep](2026-08-11-sweep.md) |
| FM-008 | 2026-08-11 | high | done | Organiser validated after the old list was already destroyed | 2026-08-11 | [sweep](2026-08-11-sweep.md) |
| FM-007 | 2026-08-11 | high | done | No rate limiting: one script could take all 28 places in seconds | 2026-08-11 | [sweep](2026-08-11-sweep.md) |
| FM-006 | 2026-08-11 | high | done | Stored XSS: pasted player names rendered unescaped in `pairings.html` | 2026-08-11 | [sweep](2026-08-11-sweep.md) |
| FM-005 | 2026-08-11 | high | done | A played session stayed "Open now" for days and still accepted joins | 2026-08-11 | [sweep](2026-08-11-sweep.md) |
| FM-004 | 2026-08-11 | high | done | Organiser cancel token was guessable from the publicly published date | 2026-08-11 | [sweep](2026-08-11-sweep.md) |
| FM-003 | 2026-08-11 | critical | done | Re-opening a live session silently deleted everyone signed up | 2026-08-11 | [sweep](2026-08-11-sweep.md) |
| FM-002 | 2026-08-11 | critical | done | Validator rejected "Ed R.", the format the page itself teaches and publishes | 2026-08-11 | [sweep](2026-08-11-sweep.md) |
| FM-001 | 2026-08-06 | critical | done | Admin password hardcoded in source in all three API handlers, committed to the repo | 2026-08-11 | seeded, pre-sweep |

## Evidence and historical notes

**2026-09-08 implementation.** User authorised the high-priority fixes. FM-018, FM-019 and FM-022 are locally implemented and tested, not deployed or committed. FM-017 still needs the rematch rule. Nine regression tests and 295 existing browser assertions pass. FM-027's pairings read-error state is now handled; the noticeboard issue remains open. See the [implementation and rollout notes](2026-09-08-high-priority-fixes.md).

**2026-09-06 sweep, completed 2026-09-07.** Added FM-017–029 after local verification. Six proposals are `planned`, not authorised for implementation. Only PM report files were changed.

**FM-011 closed 2026-09-06.** `d9ce1db` (2026-08-14) moved defaults and session times to Europe/London. `api/_lib/signup-core.js:146` uses `londonInstant`. Browser tests cover summer, winter and clock transitions.

**FM-013 closed 2026-09-06.** `f86c348` (2026-08-31) added response sequencing. `signup.html:870` discards responses older than the last applied result.

**FM-016 refreshed 2026-09-06.** `f86c348` restored busy-button text; the closed branch is reachable and member POST failures prefer server messages. Initial GET failure details still disappear at `signup.html:784`, leaving generic boot feedback at `signup.html:898`. Keep the narrower remainder open.

**FM-012 refreshed 2026-09-06.** `api/signup.js:266` and `api/signup.js:356` still refuse transitions on failed archiving. The newer `force` flag is not an archive bypass. Coordinate recoverable failures with FM-022; do not erase unarchived state as a shortcut.

**FM-001.** The shared admin password is a string literal at the top of `api/boxleague.js`, `api/pairings.js` and `api/noticeboard.js` rather than an environment variable. It is therefore in the git history of the repo and in every deployed function bundle. Anyone who can read the repo can post to the write endpoints as admin. Two parts to any fix: move the value to a Vercel environment variable alongside `GIT_TOKEN`, and change the password itself, since the current one must be treated as already disclosed. Rotating without moving it to an env var fixes nothing.

Seeded by hand on 2026-08-06 while setting up the `/pm` skill, so that the first sweep does not rediscover it.

**FM-001 closed 2026-08-11.** Moved to `process.env.ADMIN_PASSWORD` in all three handlers, each guarded so a missing variable returns 500 rather than falling through to an unauthenticated write, and the value was rotated. Confirmed live: the endpoint returns 401 to a wrong password rather than 500. The old value remains in git history permanently and must never be reused.
