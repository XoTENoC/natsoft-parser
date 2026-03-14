# LeaderboardStore

**File:** `src/store/LeaderboardStore.ts`

## Purpose

Maintains the complete in-memory leaderboard state and applies incoming XML updates to it. Supports both full (clear and rebuild) and partial (merge by line number) update modes as defined by the Natsoft protocol. The state structure mirrors the on-disk JSON format, so it can be directly serialised and deserialised.

---

## Exported interfaces

### `PositionEntry`

```typescript
interface PositionEntry {
    attributes: Record<string, unknown>;
    detail: Record<string, Record<string, unknown>>;
}
```

Holds data for one grid position:
- `attributes` — all attributes from the `<Position>` element (e.g. `Line`, `Pos`, `Comp`, `Driv`).
- `detail` — a map of `<Detail>` entries keyed by the `Driv` attribute value. In current practice this is always `"All"`, containing fields like `LastTime`, `GapLeadTime`, `TyreType`, etc.

### `LeaderboardStoreData`

```typescript
interface LeaderboardStoreData {
    tag: string;
    attributes: Record<string, unknown>;
    positions: Record<string, PositionEntry>;
}
```

The full serialisable state:
- `tag` — always `"Leaderboard"`.
- `attributes` — attributes of the `<Leaderboard>` root element (e.g. `Type`, `Lines`).
- `positions` — map keyed by `Line` number string (e.g. `"1"`, `"2"`).

---

## Class: `LeaderboardStore`

### Method: `getData()`

```typescript
getData(): LeaderboardStoreData
```

Returns a direct reference to the internal state object. The caller should not mutate this directly.

---

### Method: `loadFromDisk(saved)`

```typescript
loadFromDisk(saved: LeaderboardStoreData): void
```

Replaces the entire in-memory state with a previously serialised snapshot. Called on startup by `FeedClient` when `Leaderboard.json` exists on disk.

---

### Method: `hasPositions()`

```typescript
hasPositions(): boolean
```

Returns `true` if at least one position entry exists. Used by `FeedClient` to decide whether to render the leaderboard before the first update arrives from the feed.

---

### Method: `update(element)`

```typescript
update(element: Element): void
```

Applies a `<Leaderboard>` XML element to the store.

**Full update (`Type="full"`):**
1. Merges the root element's attributes into `this.data.attributes`.
2. Clears `this.data.positions`.
3. Rebuilds positions from all `<Position>` children.

**Partial update (`Type="part"`):**
1. Merges the root element's attributes.
2. For each `<Position>` child, merges its attributes into the existing entry for that `Line` (creating a new entry if the line is not yet known).
3. For each `<Detail>` child of a position, merges its attributes into the detail map for that `Driv` key.

This means partial updates only touch positions that are explicitly included — all others retain their previous values.

---

## State structure example

```json
{
    "tag": "Leaderboard",
    "attributes": {
        "Type": "part",
        "Lines": 20
    },
    "positions": {
        "1": {
            "attributes": {
                "Line": 1,
                "Pos": "1",
                "Comp": 42,
                "Driv": 1
            },
            "detail": {
                "All": {
                    "Driv": "All",
                    "LastTime": 89.123,
                    "GapLeadTime": 0,
                    "TyreType": "Softest"
                }
            }
        },
        "2": { ... }
    }
}
```
