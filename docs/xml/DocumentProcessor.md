# DocumentProcessor

**File:** `src/xml/DocumentProcessor.ts`

## Purpose

The central orchestrator of the application. Receives raw XML strings from `FeedClient`, parses them, routes them to the correct store or file writer based on root tag and type attribute, builds sorted leaderboard rows, and coordinates the terminal display and Flowics submission.

---

## Class: `DocumentProcessor`

### Constructor

```typescript
constructor(
    outputDir: string,
    leaderboard: LeaderboardStore,
    competitors: CompetitorStore,
    display: Display,
    flowics: FlowicsClient,
)
```

| Parameter | Description |
|---|---|
| `outputDir` | Directory to write JSON output files into |
| `leaderboard` | Leaderboard store — updated on incoming leaderboard documents |
| `competitors` | Competitor store — updated on incoming competitor documents |
| `display` | Terminal renderer — called after each leaderboard update |
| `flowics` | Flowics client — called after each leaderboard update |

---

### Public method: `process(xmlText)`

```typescript
process(xmlText: string): void
```

The main entry point called by `FeedClient` for every incoming XML document. Parses the XML and routes based on the root element:

| Root tag | Root `Type` attribute | Action |
|---|---|---|
| `Leaderboard` | any | Update leaderboard store → write `Leaderboard.json` → `renderLeaderboard()` |
| any | `full` | If `CompetitorList` — also update competitor store. Write full root JSON → done |
| `New` | any | Iterate children — dispatch each individually (see `saveNewChildren`) |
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
4. Extracts `LastTime`, `GapLeadTime`, and `TyreType` from the `"All"` detail entry.
5. Sorts rows: numeric positions first (ascending), then non-numeric (e.g. `"DNS"`, `"DNF"`) alphabetically.

**Returns:** `LeaderboardRow[]` — ready to pass to `Display.print()` or `FlowicsClient.submit()`.

---

### Public method: `renderLeaderboard()`

```typescript
renderLeaderboard(): void
```

Convenience method that:
1. Calls `buildRows()`.
2. Passes rows to `display.print(rows)`.
3. Passes rows to `flowics.submit(rows)`.

Called internally after every leaderboard update, and externally by `FeedClient` for the startup render.

---

### Private method: `saveFullRoot(root)`

Handles documents where the root element has `Type="full"`. Wraps the converted element in a `FullRootPayload` envelope and writes it to `<outputDir>/<tagName>.json`.

---

### Private method: `saveNewChildren(root)`

Handles `<New>` wrapper documents. Extracts the root's attributes as `rootMeta`, then iterates child elements:

- `Leaderboard` child → update store, write file, render.
- `CompetitorList` child → update store, write as `NewChildPayload`.
- Any other child → write as `NewChildPayload`.

---

## Output envelopes

### `FullRootPayload`

Written for any document with `Type="full"`:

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
