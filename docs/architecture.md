# Architecture

## Overview

The feed client is structured as a pipeline: raw bytes arrive over TCP, get framed into packets, reassembled into XML documents, parsed into typed objects, stored in memory, written to disk, and pushed to Flowics.

Each stage is a self-contained class with a single responsibility. Dependencies flow in one direction — lower layers know nothing about higher ones.

---

## Data flow

```
TCP socket (natsoft.com.au:8889)
        │
        ▼
  BufferedReader          Accumulates bytes; resolves readExact() promises
        │
        ▼
   PacketReader           Reads 10-byte headers, validates magic & sequence IDs,
                          concatenates multi-packet payloads into one XML string
        │
        ▼
 DocumentProcessor        Parses XML → routes by root tag / Type attribute
        │
   ┌────┴──────────────────────────────────┐
   │                                       │
   ▼                                       ▼
LeaderboardStore                    CompetitorStore
FileWriter (Leaderboard.json)       FileWriter (<tag>.json)
   │
   ▼
DocumentProcessor.buildRows()       Joins leaderboard positions with competitor
                                    lookups to produce LeaderboardRow[]
   │
   └──▶ FlowicsClient               Throttled HTTP POST to six independent
                                    Flowics ingest endpoints
```

---

## Module map

### `src/index.ts`

Entry point. Reads environment variables, constructs all class instances, and calls `FeedClient.run()`. Contains no logic of its own.

---

### `src/net/`

Handles the raw TCP layer.

| Class | Responsibility |
|---|---|
| `BufferedReader` | Wraps a `net.Socket`; provides `readExact(n)` to await exactly `n` bytes regardless of TCP fragmentation |
| `PacketReader` | Reads the 10-byte Natsoft packet header, validates magic bytes and sequence IDs, reassembles multi-packet XML documents |
| `FeedClient` | Opens the TCP connection, drives the read loop, and schedules reconnects on error |

---

### `src/xml/`

Handles XML parsing and document dispatch.

| Class | Responsibility |
|---|---|
| `XmlConverter` | Converts XML `Element` nodes into plain JS objects; handles type coercion (boolean, integer, float, string) |
| `DocumentProcessor` | Routes each incoming XML document to the correct handler; builds sorted `LeaderboardRow[]`; orchestrates file writes and Flowics submissions |

---

### `src/store/`

Holds in-memory application state.

| Class | Responsibility |
|---|---|
| `LeaderboardStore` | Holds and merges leaderboard positions; supports full (clear+rebuild) and partial (merge-by-line) updates |
| `CompetitorStore` | Holds the competitor registry; builds `competitorLookup` and `driverLookup` maps on demand |

---

### `src/output/`

Handles all output — HTTP and filesystem.

| Class | Responsibility |
|---|---|
| `FlowicsClient` | Formats and POSTs race data to six independent Flowics endpoints, each throttled independently |
| `FileWriter` | Writes JSON files atomically using a write-to-tmp then rename strategy |

---

### `src/types.ts`

Complete TypeScript type definitions for the Natsoft XML feed protocol — meetings, tracks, events, competitors, passings, leaderboard positions, sectors, and JSON output envelopes. These are reference types and are not used at runtime.

---

## Dependency graph

```
index.ts
 ├── store/LeaderboardStore
 ├── store/CompetitorStore
 ├── output/FlowicsClient
 │    └── output/FileWriter
 │         └── xml/XmlConverter
 ├── xml/DocumentProcessor
 │    ├── xml/XmlConverter
 │    ├── output/FileWriter
 │    │    └── xml/XmlConverter
 │    ├── store/LeaderboardStore
 │    │    └── xml/XmlConverter
 │    ├── store/CompetitorStore
 │    ├── output/FlowicsClient
 │    └── types
 └── net/FeedClient
      ├── net/BufferedReader
      └── net/PacketReader
           └── net/BufferedReader
```

---

## Natsoft packet protocol

The Natsoft feed sends XML documents framed in one or more sequential binary packets.

### Packet header (10 bytes)

| Bytes | Content |
|---|---|
| 0–2 | Magic bytes `!@#` (ASCII `0x21 0x40 0x23`) |
| 3–7 | Payload length as a zero-padded 5-char ASCII decimal string (e.g. `00142`) |
| 8 | Previous packet ID character (`=` if this is the first packet in a document) |
| 9 | Next packet ID character (`=` if this is the last packet in a document) |

### Packet ID sequence

IDs cycle: `A` → `B` → … → `Z` → `a` → `b` → … → `z` → `A` → …

A single-packet document has `prevId = '='` and `nextId = '='`.

### Document types

| Root tag | Root `Type` attribute | Behaviour |
|---|---|---|
| `Leaderboard` | `full` | Clears all positions, rebuilds from scratch, writes JSON, submits to Flowics |
| `Leaderboard` | `part` | Merges incoming positions by `Line` number, writes JSON, submits to Flowics |
| `New` | — | Container — each child element is processed individually |
| `CompetitorList` | `full` | Replaces the competitor registry, writes JSON, submits to Flowics |
| `Grid` | any | Writes `Grid.json`, enriches rows with driver/team data, submits to Flowics |
| `PointsSeries` | any | Writes JSON, submits position array to Flowics |
| `PointsTeam` | any | Writes JSON, submits position array to Flowics |
| `Counters` | — | Writes JSON and submits to Flowics only for `Type=Time`, `Laps`, or `Elapsed` |
| `Status` / `Heartbeat` | — | Writes JSON; exits the process if `Status=Ended` |
| Any other `Type="full"` | `full` | Written as a JSON file using the root tag name |

---

## Reconnection behaviour

If the TCP connection drops or a packet parse error occurs, `FeedClient` destroys the socket and schedules a reconnect after 2 seconds. In-memory state (leaderboard, competitors) is preserved across reconnects. The feed will send a full leaderboard update after reconnection, which will overwrite the in-memory state cleanly.
