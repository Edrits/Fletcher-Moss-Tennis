# High-priority implementation, 2026-09-08

> **Numbering.** The FM numbers FM-017 to FM-029 in this report were renumbered on 2026-11-30, because a later sweep used the same numbers. Add 26 to each: FM-017 here is FM-043 in [BACKLOG.md](BACKLOG.md), up to FM-029, which is FM-055. Numbers below FM-017 are unchanged.

Three of the four high-priority findings are implemented and verified locally. Nothing has been committed, pushed or deployed. Live member data and the existing root JSON files were not changed.

| Finding | Local outcome |
|---|---|
| FM-018 | Duplicate names are rejected on paste, import, rename, generation and API save. The API checks that every named player appears exactly once per generated game, including sitters. Names are trimmed consistently in the roster and games. |
| FM-019 | Pairings credentials have an in-memory fallback when session storage throws. Loading the board no longer depends on storage availability. Failed board reads show a retry state and cannot save fallback data over the real board. |
| FM-022 | All sign-up writers share atomic Redis transition and session-generation checks. The old list is frozen before archiving; replacement and organiser seating happen atomically afterwards. Archive failures retain the list and expose an authenticated Resume session update action. |
| FM-017 | Still planned. Need the club rule: can a pair record more than one match within the same league round? No league code or historical results changed. |

## Verification

- Nine Node regression tests pass with real Lua on a disposable Redis 7.2.6 instance. Redis REST and GitHub transport are mocked; no live credentials or services are used. Covers concurrent joins, capacity, old-session requests, archive failure/resume, archived credential exclusion, pairings validation and denied storage.
- Existing browser suite: 295/295 assertions pass at `/test-signup.html`.
- Browser fixtures confirm the blocked-storage pairings board renders, duplicate generation produces no games, and a paused sign-up retains its player with the recovery action visible. Fixtures use 375px-wide frames and mocked API responses. Historical PM fixture weather errors are expected because it supplies non-weather mock data; these are not evidence of a live weather failure.
- `git diff --check` passes. Production deployment behaviour and real Upstash/GitHub integration remain unverified.

Run the regression suite with Node and a local Redis installation:

```sh
FMST_REDIS_SERVER=/absolute/path/to/redis-server node --test tests/high-priority.test.mjs
```

The matching `redis-cli` must be beside `redis-server`. Without the variable, Redis integration tests are skipped. The runner creates and removes only its own temporary database and socket. Browser fixtures are in `tests/browser-high-priority.html` and `PM-REPORTS/2026-09-06-browser-checks.html`; both directories are excluded from deployment.

## Rollout and recovery

- Deploy the sign-up page, API and new helper modules together, outside an active joining window. Old pages must refresh to obtain `sessionId`; requests without it fail closed. Do not reset or replace a session while an older deployment may still have in-flight writers.
- Existing live Redis queue and metadata keys are retained. Legacy sessions receive a derived identity on read; new sessions use a random generation identifier.
- The new `fm:signup:transition` key deliberately has no expiry. If archiving fails, restore GitHub access and use Resume session update. Do not delete this key or clear the queue manually. A permanent archive outage still requires organiser intervention; FM-012 is not closed.
- New history files use `signups/<date>-<transition-id>.json` so rebuilding the same day cannot overwrite a previous list. Existing date-only archives remain untouched. Retries recognise identical existing archives. Concurrent resumes are safe but one caller can receive a stale/conflict response and should refresh.
- Preserve the existing sign-up credential-storage medium finding FM-020, keyboard-accessibility and other backlog work for a separate change. The noticeboard half of FM-027 remains unresolved.
