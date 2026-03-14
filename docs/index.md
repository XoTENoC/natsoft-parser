# Natsoft Parser — Documentation

A live race timing feed client for the Natsoft timing system. Connects over TCP, parses the proprietary XML packet protocol, maintains a live leaderboard, writes JSON output files, renders a terminal table, and pushes data to Flowics for broadcast graphics.

---

## Getting started

- [Setup guide](./setup.md) — Installation, configuration, running, and output files

## Reference

- [Architecture](./architecture.md) — System overview, data flow diagram, module map, and protocol reference

## Module documentation

### net/
| File | Description |
|---|---|
| [BufferedReader](./net/BufferedReader.md) | TCP socket abstraction for exact-byte reads |
| [PacketReader](./net/PacketReader.md) | Natsoft packet framing and XML document reassembly |
| [FeedClient](./net/FeedClient.md) | Connection lifecycle, read loop, and reconnection |

### xml/
| File | Description |
|---|---|
| [XmlConverter](./xml/XmlConverter.md) | XML element → plain JS object conversion and type coercion |
| [DocumentProcessor](./xml/DocumentProcessor.md) | XML routing, row building, and output orchestration |

### store/
| File | Description |
|---|---|
| [LeaderboardStore](./store/LeaderboardStore.md) | In-memory leaderboard state with full/partial update support |
| [CompetitorStore](./store/CompetitorStore.md) | Competitor registry and driver lookup maps |

### output/
| File | Description |
|---|---|
| [Display](./output/Display.md) | Terminal table renderer |
| [FlowicsClient](./output/FlowicsClient.md) | Throttled HTTP submission to Flowics |
| [FileWriter](./output/FileWriter.md) | Atomic JSON file writes |

### Other
| File | Description |
|---|---|
| [types.ts](./types.md) | Full Natsoft XML protocol type definitions and output envelopes |
