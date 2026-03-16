# DocumentProcessor

**File:** `src/xml/DocumentProcessor.ts`

## Purpose

The central orchestrator of the application. Receives raw XML strings from `FeedClient`, parses them, routes them to the correct store or file writer based on root tag and type attribute, builds sorted leaderboard rows, and coordinates Flowics submissions.

---

## Class: `DocumentProcessor`

### Constructor

```typescript
constructor(
    outputDir: string,
    leaderboard: LeaderboardStore,
    competitors: CompetitorStore,
    flowics: FlowicsClient,
)
```

| Parameter | Description |
|---|---|
| `outputDir` | Directory to write JSON output files into |
| `leaderboard` | Leaderboard store — updated on incoming leaderboard documents |
| `competitors` | Competitor store — updated on incoming competitor documents |
| `flowics` | Flowics client — called to submit data to each configured endpoint |

---

### Public method: `process(xmlText)`

```typescript
process(xmlText: string): void
```

The main entry point called by `FeedClient` for every incoming XML document. Parses the XML and routes based on the root element:

| Root tag | Root `Type` attribute | Action |
|---|---|---|
| `Leaderboard` | any | Update leaderboard store → write `Leaderboard.json` → `renderLeaderboard()` |
| any | `full` | If `CompetitorList` — update competitor store and submit to Flowics. Write full root JSON |
| `New` | any | Iterate children — dispatch each individually (see `saveNewChildren`) |
| `PointsSeries` | any | Write full root JSON → submit position array to Flowics |
| `PointsTeam` | any | Write full root JSON → submit position array to Flowics |
| `Counters` | — | If `Type` is `Time`, `Laps`, or `Elapsed` — write JSON and submit to Flowics |
| `Status` / `Heartbeat` | — | Write JSON; if `Status=Ended` — exit the process |
| anything else | — | Ignored |

---

### Public method: `buildRows()`

```typescript
buildRows(): LeaderboardRow[]
```

Constructs a sorted array of `LeaderboardRow` objects from the current leaderboard and competitor stores.

**Steps:**

1. Calls `competitors.buildLookups()` to get `competitorLookup` and `driverLookup` maps.
2. Iterates all positions in `leaderboard.getData().positions`.
3. For each position, looks up the driver by `"<compId>:<drivId>"` key. Falls back to the first listed driver for the competitor if no exact match is found.
4. Extracts fields from the `"All"` detail entry.
5. Sorts rows: numeric positions first (ascending), then non-numeric (e.g. `"DNS"`, `"DNF"`) alphabetically.

**Fields extracted per row:**

| Row field | Source (`LeaderboardDetail`) |
|---|---|
| `lapTime` | `LastTime` |
| `gap` | `GapLeadTime` |
| `tyreType` | `TyreType` |
| `fastSec1Time` | `FastSec1Time` |
| `fastSec2Time` | `FastSec2Time` |
| `fastSec3Time` | `FastSec3Time` |
| `lastSec1Time` | `LastSec1Time` |
| `lastSec2Time` | `LastSec2Time` |
| `lastSec3Time` | `LastSec3Time` |
| `pitStops` | `PitStops` |
| `pitStopTime` | `PitStopTime` |
| `pitLaneFlag` | `PitLaneFlag` |
| `pitLaneIn` | `PitLaneIn` |
| `pitLaneTime` | `PitLaneTime` |
| `speedTrap` | `SpeedTrap` |

**Returns:** `LeaderboardRow[]` — ready to pass to `FlowicsClient.submit()`.

---

### Public method: `renderLeaderboard()`

```typescript
renderLeaderboard(): void
```

Convenience method that calls `buildRows()` and passes the result to `flowics.submit()`.

Called internally after every leaderboard update.

---

### Private method: `saveFullRoot(root)`

Handles documents where the root element has `Type="full"`. Wraps the converted element in a `FullRootPayload` envelope and writes it to `<outputDir>/<tagName>.json`.

---

### Private method: `extractPositions(data)`

Normalises a `Position` field from a converted XML object into a flat array. The NATSOFT feed returns a single object when there is one position, or an array when there are many — this always returns an array. Returns an empty array if no `Position` field is present.

---

### Private method: `saveNewChildren(root)`

Handles `<New>` wrapper documents. Extracts the root's attributes as `rootMeta`, then iterates child elements:

- `Leaderboard` child → update store, write file, call `renderLeaderboard()`.
- `CompetitorList` child → update competitor store, submit `Competitor` array to Flowics, write as `NewChildPayload`.
- `PointsSeries` child → submit position array to Flowics, write as `NewChildPayload`.
- `PointsTeam` child → submit position array to Flowics, write as `NewChildPayload`.
- Any other child → write as `NewChildPayload`.

---

### Private method: `handleCounters(root)`

Handles `<Counters>` root elements. Skips the document entirely if `Type` is not `Time`, `Laps`, or `Elapsed`. Otherwise writes `Counters.json` and submits to Flowics.

---

### Private method: `handleStatusOrHeartbeat(root)`

Handles `<Status>` and `<Heartbeat>` root elements. Writes the element as a JSON file. If the `Status` attribute equals `"Ended"`, logs a message and calls `process.exit(0)`.

---

## Output envelopes

### `FullRootPayload`

Written for any document with `Type="full"`, and for `PointsSeries`, `PointsTeam`, `Counters`, `Status`, and `Heartbeat` root tags:

```json
{
    "tag": "Meeting",
    "data": { ... converted element attributes and children ... }
}
```

### `NewChildPayload`

Written for children of a `<New>` document:

```json
{
    "tag": "Counters",
    "root_tag": "New",
    "root_meta": { "TOD": 1234567890, "Seq": 42 },
    "data": { ... converted child element ... }
}
```

---

## Sorting behaviour

Numeric positions (strings containing only digits) are sorted numerically ahead of any non-numeric value. Non-numeric values (e.g. `"DNS"`, `"DNF"`, `"P"`) are sorted alphabetically after all numeric positions.

```
1, 2, 3, ... 20, DNS, DNF, P
```
