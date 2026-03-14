# CompetitorStore

**File:** `src/store/CompetitorStore.ts`

## Purpose

Holds the parsed `CompetitorList` payload and provides on-demand lookup maps for resolving competitor and driver information by ID. Used by `DocumentProcessor.buildRows()` to enrich leaderboard position data with driver names and codes.

---

## Exported interfaces

### `DriverInfo`

```typescript
interface DriverInfo {
    name: string;
    code: string;
}
```

The resolved display name and abbreviated 3-character code for a driver.

### `CompetitorLookups`

```typescript
interface CompetitorLookups {
    competitorLookup: Map<string, Record<string, unknown>>;
    driverLookup: Map<string, DriverInfo>;
}
```

The result of `buildLookups()`:
- `competitorLookup` — keyed by competitor ID string. Value is the full competitor object.
- `driverLookup` — keyed by `"<compId>:<drivId>"`. Value is `DriverInfo` (name + code).

---

## Class: `CompetitorStore`

### Method: `setData(data)`

```typescript
setData(data: Record<string, unknown>): void
```

Stores a new `CompetitorList` data object, replacing any previously held data. Called by `DocumentProcessor` when a `CompetitorList` document arrives (either as a full root or as a child of a `<New>` document).

---

### Method: `getData()`

```typescript
getData(): Record<string, unknown> | undefined
```

Returns the raw stored data, or `undefined` if none has been loaded. Not used internally but available for inspection.

---

### Method: `buildLookups()`

```typescript
buildLookups(): CompetitorLookups
```

Iterates the stored competitor list and builds two `Map` instances.

**Algorithm:**

1. Extract the `Competitor` field from the data (wrapping a single object in an array if needed).
2. For each competitor:
   - Add to `competitorLookup` keyed by `competitor.ID`.
   - Extract the `Driver` field (wrapping single driver as needed).
   - For each driver, add to `driverLookup` keyed by `"<compId>:<drivId>"`.
3. Return both maps.

If no data has been loaded, both maps are returned empty. This is safe — `DocumentProcessor.buildRows()` handles the missing-data case gracefully with a fallback.

---

## Driver resolution in `DocumentProcessor`

`buildRows()` uses the lookup maps in a two-step resolution:

1. **Exact match** — look up `driverLookup.get("<compId>:<drivId>")` using the `Comp` and `Driv` attributes from the leaderboard position.
2. **Fallback** — if no exact match, look up `competitorLookup.get(compId)` and use the first driver in the competitor's driver list.

This handles cases where a position's `Driv` ID does not match any driver in the registry (e.g. team cars with a single listed driver).
