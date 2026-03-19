# FlowicsClient

**File:** `src/output/FlowicsClient.ts`

## Purpose

Submits live race data to the Flowics graphics platform via HTTP POST across six independent endpoints. Each endpoint has its own throttle to avoid flooding the Flowics API. When debug mode is enabled, every outbound payload is also written to disk for inspection.

---

## Exported interfaces

### `GridRow`

```typescript
interface GridRow {
    position: unknown;
    driverName: string;
    driverCode: string;
    teamName: string;
    teamCode: string;
    carNumber: string;
    sponsor: string;
    vehicle: string;
}
```

The row format built by `DocumentProcessor.buildGridRows()` and consumed by `FlowicsClient.submitGrid()`. Fields are resolved from the competitor store using the grid's `Comp` attribute.

---

### `LeaderboardRow`

```typescript
interface LeaderboardRow {
    position: unknown;
    code: string;
    name: string;
    lapTime: unknown;
    gap: unknown;
    tyreType: unknown;
    fastSec1Time: unknown;
    fastSec2Time: unknown;
    fastSec3Time: unknown;
    lastSec1Time: unknown;
    lastSec2Time: unknown;
    lastSec3Time: unknown;
    pitStops: unknown;
    pitStopTime: unknown;
    pitLaneFlag: unknown;
    pitLaneIn: unknown;
    pitLaneTime: unknown;
    speedTrap: unknown;
}
```

The row format built by `DocumentProcessor.buildRows()` and consumed by `FlowicsClient.submit()`. Fields typed as `unknown` may be numbers or strings depending on whether the value was parseable from XML.

---

### `FlowicsEndpoint`

```typescript
interface FlowicsEndpoint {
    bearerToken: string;
    url: string;
}
```

A token + URL pair for a single Flowics datasource ingest endpoint. If either field is empty, the HTTP call is silently skipped while debug output is still written.

---

### `FlowicsConfig`

```typescript
interface FlowicsConfig {
    leaderboard: FlowicsEndpoint;
    grid: FlowicsEndpoint;
    pointsSeries: FlowicsEndpoint;
    pointsTeam: FlowicsEndpoint;
    competitorList: FlowicsEndpoint;
    counters: FlowicsEndpoint;
    debugMode: boolean;
    outputDir: string;
    throttleMs?: number;
}
```

| Field | Default | Description |
|---|---|---|
| `leaderboard` | — | Endpoint for leaderboard position data |
| `grid` | — | Endpoint for starting grid data |
| `pointsSeries` | — | Endpoint for points series standings |
| `pointsTeam` | — | Endpoint for points team standings |
| `competitorList` | — | Endpoint for competitor and driver registry |
| `counters` | — | Endpoint for live timing counters |
| `debugMode` | — | When `true`, each payload is written to a JSON file in `outputDir` |
| `outputDir` | — | Directory for debug output files |
| `throttleMs` | `5000` | Minimum ms between submissions for leaderboard, grid, points, and competitor endpoints |

---

## Class: `FlowicsClient`

### Constructor

```typescript
constructor(config: FlowicsConfig)
```

Creates independent throttled submission functions for each endpoint. The counters endpoint uses a fixed 1-second throttle regardless of `throttleMs`, since it carries live timing information that needs to stay current. All other endpoints use `throttleMs` (default 5 seconds).

---

### Method: `submit(rows)`

```typescript
submit(rows: LeaderboardRow[]): void
```

Submits leaderboard data to the leaderboard endpoint, throttled. The payload structure is:

```json
{
    "LeaderBoard": {
        "positions": [
            {
                "position": 1,
                "code": "SMI",
                "name": "John Smith",
                "lapTime": 89.1,
                "lapTimeDirty": "1:29.1",
                "gap": "LEADER",
                "tyreType": "Softest",
                "fastSec1Time": 28.4,
                "fastSec2Time": 31.1,
                "fastSec3Time": 29.6,
                "lastSec1Time": 28.6,
                "lastSec2Time": 31.3,
                "lastSec3Time": 29.9,
                "pitStops": 1,
                "pitStopTime": 24.5,
                "pitLaneFlag": "G",
                "pitLaneIn": 1234567890,
                "pitLaneTime": 45.2,
                "speedTrap": 241.3
            }
        ]
    }
}
```

Lap time and gap are formatted by private helpers — see below.

---

### Method: `submitGrid(rows)`

```typescript
submitGrid(rows: GridRow[]): void
```

Submits starting grid data to the grid endpoint, throttled. The payload structure is:

```json
{
    "Grid": {
        "positions": [
            {
                "position": 1,
                "driverName": "John Smith",
                "driverCode": "SMI",
                "teamName": "Smith Racing",
                "teamCode": "SR",
                "carNumber": "17",
                "sponsor": "Acme Corp",
                "vehicle": "Ford Mustang GT3"
            }
        ]
    }
}
```

---

### Method: `submitPointsSeries(positions)`

```typescript
submitPointsSeries(positions: unknown[]): void
```

Submits points series standings to the points series endpoint, throttled. Payload:

```json
{
    "PointsSeries": {
        "positions": [ ... ]
    }
}
```

---

### Method: `submitPointsTeam(positions)`

```typescript
submitPointsTeam(positions: unknown[]): void
```

Submits points team standings to the points team endpoint, throttled. Payload:

```json
{
    "PointsTeam": {
        "positions": [ ... ]
    }
}
```

---

### Method: `submitCompetitorList(competitors)`

```typescript
submitCompetitorList(competitors: unknown[]): void
```

Submits the competitor array to the competitor list endpoint, throttled. Payload:

```json
{
    "CompetitorList": {
        "competitors": [ ... ]
    }
}
```

---

### Method: `submitCounters(data)`

```typescript
submitCounters(data: Record<string, unknown>): void
```

Submits counter data to the counters endpoint, throttled at 1 second. Payload:

```json
{
    "Counters": {
        "Type": "Time",
        "Count": 42,
        "Elapsed": 3601.5,
        ...
    }
}
```

---

### Private method: `formatLapTime(lapTime)`

```typescript
private formatLapTime(lapTime: unknown): string
```

Converts a raw lap time in seconds to a `M:SS.d` display string (one decimal place):

| Input | Output |
|---|---|
| `null`, `undefined`, or `""` | `""` |
| Non-numeric or `<= 0` | `""` |
| `89.1` | `"1:29.1"` |
| `152.3` | `"2:32.3"` |

---

### Private method: `formatGapTime(gap, position)`

```typescript
private formatGapTime(gap: unknown, position: unknown): string
```

Converts a raw gap-to-leader value to a display string:

| Input | Output |
|---|---|
| `position === 1` AND gap is `0`, `"0"`, `null`, `undefined`, or `""` | `"LEADER"` |
| `"?"` | `"OUT"` |
| Non-numeric string | `"OUT"` |
| Seconds < 60 | `"+S.d"` (e.g. `"+4.3"`) |
| Seconds ≥ 60 | `"M:SS.d"` (e.g. `"1:04.2"`) |

Gap is formatted to one decimal place. `"LEADER"` is only returned for position 1 — other competitors with a zero or missing gap fall through to normal numeric formatting.

---

### Private method: `post(endpoint, payload, debugName)`

Shared HTTP POST helper used by all submit methods. If `debugMode` is enabled, writes the payload to `<outputDir>/flowics_debug_<debugName>.json` before sending. Skips the HTTP call entirely if the endpoint URL or bearer token is empty.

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

This ensures Flowics always receives the most recent state after any burst of updates. The counters endpoint uses a 1-second window to keep timing data current. All other endpoints (leaderboard, grid, points series, points team, competitor list) share the same configurable throttle window.
