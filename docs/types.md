# types.ts

**File:** `src/types.ts`

## Purpose

Comprehensive TypeScript type definitions for the Natsoft race timing XML feed protocol. These types describe the structure of every document type that the feed can send, as well as the JSON output envelope formats used by `FileWriter`.

These types are **reference types** — they are not used at runtime by the feed client itself, which operates on dynamically converted `Record<string, unknown>` objects. They serve as documentation and can be used by consumers of the output JSON files.

---

## Shared primitives

| Type | Values |
|---|---|
| `YesNo` | `"Y"` \| `"N"` |
| `EventStatus` | `"WaitStart"` \| `"Green"` \| `"Red"` \| `"Yellow"` \| `"Checkered"` \| `"Ended"` |
| `FlagStatus` | `"Green"` \| `"Red"` \| `"Yellow"` \| `"Checkered"` \| `"End"` |
| `SubStatus` | `""` \| `"SafetyCar"` \| `"FCY"` |
| `MeetingType` | `"Cars"` \| `"Bikes"` \| `"Karts"` \| `"Speedboats"` |
| `Discipline` | `"Circuit"` \| `"Speedway"` |
| `RecordType` | `"full"` \| `"part"` |
| `EventType` | `"Practice"` \| `"Qualify"` \| `"Race"` \| `"Regularity"` \| `"SprintRelay"` \| `"HillClimb"` \| `"OverrideQual"` |
| `TyreType` | `""` \| `"Hardest"` \| `"Softest"` \| `"Wet"` |
| `CounterType` | `"Time"` \| `"Laps"` \| `"Elapsed"` \| `"CountDown"` \| `"CountPit"` \| `"Blank"` |

---

## Document types

### `PacketHeader`

Low-level representation of the 10-byte packet header. Describes `payloadLength`, `prevId`, and `nextId`. See [PacketReader](./net/PacketReader.md) for protocol details.

### `RootMeta`

Attributes present on most root XML elements:
- `TOD` — time of day when the packet was sent (Unix timestamp in seconds).
- `Seq` — document sequence number.

### `Meeting`

Meeting-level metadata: date, description, type (Cars/Bikes/Karts/Speedboats), discipline (Circuit/Speedway), GMT offset, and link type.

### `Track`

Track configuration: code, name, length (km), minimum lap time, pole position side, pit configuration, intermediate and position lines.

Sub-interfaces: `PosLine`, `PitMain`, `PitEntry`, `PitExit`, `ShortCut`, `CurbHop`.

### `Event`

Event (session) configuration: code, type (Practice/Qualify/Race/etc.), option, duration (laps and/or seconds), tyre rules, points configuration, and lap record information.

### `CategoryList` / `Category` / `CategoryClass`

Category configuration including grid settings, tyre codes, colour coding, and class breakdown.

### `CompetitorList` / `Competitor` / `Driver`

The competitor registry. Each `Competitor` has an ID, code, number, vehicle, and one or more `Driver` entries. Each `Driver` has an ID, name, abbreviated name (5 chars), 3-char code, and export code.

### `Grid` / `GridPosition`

Starting grid positions — maps position line numbers to competitor IDs.

### `PointsSeries` / `SeriesPosition`

Championship points standings by driver, including penalties, drops, and totals.

### `PointsTeam` / `TeamPosition`

Team championship standings.

### `Heartbeat`

Periodic status ping: `EventStatus`, `SubStatus`, and `TrackTemp`.

### `Message`

Race control messages (`Control`) and corporate messages (`Corporate`).

### `Counters`

Live session timer: type, current count, elapsed seconds, red flag stop time, status, and track temperature.

### `Status`

Flag/status change events: status, sub-status, time of day, event code, part number, and sub-part.

### `Flag`

Individual flag events with timing and session context.

### `Fastest`

Fastest lap/sector tracking across competitors and drivers for the main line and all intermediate and sector lines.

### `Passing` / `Seen`

Individual transponder crossing events: competitor, transmitter, passing type, time, sector, and active status. `Seen` is an alias for `Passing`.

---

## Leaderboard types

### `Leaderboard` / `LeaderboardPosition` / `LeaderboardDetail`

The most data-rich document type. `LeaderboardDetail` contains approximately 60 fields per position including:

- Lap counts and times (`LastLap`, `LastTime`, `FastTime`)
- Gap to leader and next car (`GapLeadTime`, `GapNextTime`, live versions)
- Tyre data (`TyreType`, `TyreHardestLaps`, `TyreSoftestLaps`, `TyreWetLaps`)
- Pit information (`PitLaneFlag`, `PitLaneIn`, `PitStops`, `PitStopTime`)
- Sector times (`LastSec1Time`–`LastSec3Time`, `FastSec1Time`–`FastSec3Time`)
- Points (`PointsMeeting`, `LivePointsMeeting`)
- Status flags (`OutLap`, `CurbHop`, `ShortCut`)

### `Sectors` / `SectorDetail`

Per-passing sector timing data with dynamic field names keyed by position line index (e.g. `TOD0`, `Time1`, `FPos2`).

---

## JSON output envelopes

### `FullRootPayload`

Used when a full-type root document is written:

```typescript
interface FullRootPayload {
    tag: string;                    // Root element tag name
    data: Record<string, unknown>;  // Converted element contents
}
```

### `NewChildPayload`

Used when a child of a `<New>` document is written:

```typescript
interface NewChildPayload {
    tag: string;                       // Child element tag name
    root_tag: string;                  // "New"
    root_meta: Record<string, unknown>; // Attributes of the <New> element (TOD, Seq)
    data: Record<string, unknown>;     // Converted child element contents
}
```
