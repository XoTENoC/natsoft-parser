# FlowicsClient

**File:** `src/output/FlowicsClient.ts`

## Purpose

Submits live leaderboard data to the Flowics graphics platform via HTTP POST. Submissions are throttled so that rapid back-to-back leaderboard updates do not flood the Flowics API — at most one request is made per throttle window, with both the leading and trailing edges fired.

---

## Exported interface: `LeaderboardRow`

```typescript
interface LeaderboardRow {
    position: unknown;
    code: string;
    name: string;
    lapTime: unknown;
    gap: unknown;
    tyreType: unknown;
}
```

The row format shared between `DocumentProcessor`, `Display`, and `FlowicsClient`. `position`, `lapTime`, `gap`, and `tyreType` are typed as `unknown` because they may be numbers or strings depending on whether the value was parseable.

---

## Class: `FlowicsClient`

### Constructor

```typescript
constructor(bearerToken: string, url: string, throttleMs?: number)
```

| Parameter | Default | Description |
|---|---|---|
| `bearerToken` | — | Flowics API bearer token (from `FLOWICS_BEARER_TOKEN` env var) |
| `url` | — | Full Flowics datasource ingest URL (from `FLOWICS_URL` env var) |
| `throttleMs` | `5000` | Minimum milliseconds between API calls |

---

### Method: `submit(rows)`

```typescript
submit(rows: LeaderboardRow[]): void
```

Triggers a throttled submission. Calls the internal `doSubmit` via lodash `throttle` with `{ leading: true, trailing: true }`:

- **Leading edge** — the first call fires immediately.
- **Trailing edge** — if calls arrive during the cooldown, the last one fires at the end of the window.
- Calls arriving in between (not first, not last in a window) are dropped.

---

### Private method: `formatGapTime(gap)`

```typescript
private formatGapTime(gap: unknown): string
```

Converts a raw gap-to-leader value to a display string:

| Input | Output |
|---|---|
| `0`, `"0"`, `null`, `undefined`, `""` | `"LEADER"` |
| `"?"` | `"OUT"` |
| Non-numeric string | `"OUT"` |
| Seconds < 60 | `"S.mmm"` (e.g. `"4.230"`) |
| Seconds ≥ 60 | `"M:SS.mmm"` (e.g. `"1:04.230"`) |

---

### Private method: `doSubmit(rows)`

```typescript
private doSubmit(rows: LeaderboardRow[]): void
```

Formats the rows into the Flowics payload structure and sends an HTTP POST:

```json
{
    "LeaderBoard": {
        "positions": [
            {
                "position": 1,
                "code": "SMI",
                "name": "John Smith",
                "lapTime": "89.123",
                "gap": "LEADER",
                "tyreType": "Softest"
            },
            ...
        ]
    }
}
```

The request includes an `Authorization: Bearer <token>` header and `Content-Type: application/json`.

HTTP errors (non-2xx responses) are logged to stderr. Network errors are also caught and logged. Neither prevents the application from continuing.

---

## Throttle behaviour

With a 5-second throttle window and `leading: true, trailing: true`:

```
t=0s   update arrives → fires immediately (leading edge)
t=1s   update arrives → queued
t=2s   update arrives → replaces queued
t=5s   window ends → fires with t=2s data (trailing edge)
t=6s   update arrives → fires immediately (new window)
```

This ensures Flowics always receives the most recent state after any burst of updates, without overwhelming the API during rapid timing changes.
