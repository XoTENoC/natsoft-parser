# Setup Guide

## Overview

`natsoft-parser` is a Node.js/TypeScript client that connects to the Natsoft race timing system over TCP, parses the proprietary XML packet feed, maintains a live in-memory leaderboard, writes JSON output files, and pushes race data to Flowics for broadcast graphics.

---

## Requirements

- **Node.js** v18 or later (v22 recommended)
- **npm** v9 or later

---

## Installation

```bash
# Clone or copy the project folder, then install dependencies
npm install
```

---

## Configuration

All runtime configuration is loaded from a `.env` file in the project root. A template is provided:

```bash
cp .env.example .env
```

Then edit `.env` with your values:

| Variable | Default | Description |
|---|---|---|
| `NATSOFT_HOST` | `natsoft.com.au` | Hostname of the Natsoft timing server |
| `NATSOFT_PORT` | `8889` | TCP port of the Natsoft timing feed |
| `OUTPUT_DIR` | `natsoft_json` | Directory where JSON output files are written |
| `FLOWICS_LEADERBOARD_BEARER_TOKEN` | _(required)_ | Bearer token for the leaderboard Flowics endpoint |
| `FLOWICS_LEADERBOARD_URL` | _(required)_ | Flowics ingest URL for leaderboard data |
| `FLOWICS_GRID_BEARER_TOKEN` | _(optional)_ | Bearer token for the grid Flowics endpoint |
| `FLOWICS_GRID_URL` | _(optional)_ | Flowics ingest URL for starting grid data |
| `FLOWICS_POINTS_SERIES_BEARER_TOKEN` | _(optional)_ | Bearer token for the points series Flowics endpoint |
| `FLOWICS_POINTS_SERIES_URL` | _(optional)_ | Flowics ingest URL for points series data |
| `FLOWICS_POINTS_TEAM_BEARER_TOKEN` | _(optional)_ | Bearer token for the points team Flowics endpoint |
| `FLOWICS_POINTS_TEAM_URL` | _(optional)_ | Flowics ingest URL for points team data |
| `FLOWICS_COMPETITOR_LIST_BEARER_TOKEN` | _(optional)_ | Bearer token for the competitor list Flowics endpoint |
| `FLOWICS_COMPETITOR_LIST_URL` | _(optional)_ | Flowics ingest URL for competitor list data |
| `FLOWICS_COUNTERS_BEARER_TOKEN` | _(optional)_ | Bearer token for the counters Flowics endpoint |
| `FLOWICS_COUNTERS_URL` | _(optional)_ | Flowics ingest URL for counter/timing data |
| `FLOWICS_DEBUG` | `false` | When `true`, writes each Flowics payload to a JSON file in `OUTPUT_DIR` |

> **Important:** Never commit `.env` to version control. Only commit `.env.example`.
>
> Endpoints with an empty URL or token are silently skipped — only configure the endpoints you need.

### Flowics URL format

```
https://discover.flowics.com/discover/public/datasources/company/<company_id>/datasource_input/<datasource_id>/ingest/content
```

---

## Running

### Development (live reload)

```bash
npm run dev
```

Uses `tsx watch` — the process restarts automatically when source files change.

### Production / one-shot

```bash
npm start
```

Runs the feed client directly with `tsx`. The process stays alive indefinitely, reconnecting after any connection failure. It will exit automatically if the feed sends a `Status=Ended` signal.

### Build to JavaScript

```bash
npm run build
```

Compiles TypeScript to `dist/`. The compiled output can then be run with:

```bash
node dist/index.js
```

---

## Linting

```bash
npm run lint
```

ESLint is configured to enforce:
- **Tabs** for indentation
- **Double quotes** for strings
- **Semicolons** required

To auto-fix violations:

```bash
npx eslint src --fix
```

---

## Output files

On each update the feed client writes JSON files to the configured `OUTPUT_DIR` (default: `natsoft_json/`). Files are written atomically (via a `.tmp` rename) so external consumers never see a partial write. All files are overwritten from fresh on each run.

| File | Contents |
|---|---|
| `Leaderboard.json` | Current merged leaderboard state (positions + detail) |
| `Grid.json` | Starting grid positions (line and competitor ID) |
| `CompetitorList.json` | Full competitor and driver registry |
| `Counters.json` | Latest counter data (only for Type=Time, Laps, or Elapsed) |
| `Status.json` | Latest event status |
| `Heartbeat.json` | Latest heartbeat status |
| `Meeting.json` | Meeting metadata (name, date, type, discipline, etc.) |
| _(others)_ | Any other document types broadcast by the timing system |

When `FLOWICS_DEBUG=true`, an additional set of debug files is written:

| File | Contents |
|---|---|
| `flowics_debug_leaderboard.json` | Last payload sent to the leaderboard endpoint |
| `flowics_debug_grid.json` | Last payload sent to the grid endpoint |
| `flowics_debug_points_series.json` | Last payload sent to the points series endpoint |
| `flowics_debug_points_team.json` | Last payload sent to the points team endpoint |
| `flowics_debug_competitor_list.json` | Last payload sent to the competitor list endpoint |
| `flowics_debug_counters.json` | Last payload sent to the counters endpoint |

---

## Project structure

```
natsoft-parser/
├── src/
│   ├── index.ts              Entry point — wires all classes together
│   ├── types.ts              Full Natsoft XML protocol type definitions
│   ├── net/
│   │   ├── BufferedReader.ts TCP socket abstraction for exact-byte reads
│   │   ├── PacketReader.ts   Packet framing and XML document reassembly
│   │   └── FeedClient.ts     Connection management and read loop
│   ├── xml/
│   │   ├── XmlConverter.ts   XML element → plain JS object conversion
│   │   └── DocumentProcessor.ts  XML routing, row building, and orchestration
│   ├── store/
│   │   ├── LeaderboardStore.ts   In-memory leaderboard state
│   │   └── CompetitorStore.ts    Competitor and driver lookup maps
│   └── output/
│       ├── FlowicsClient.ts  Throttled HTTP submission to Flowics
│       └── FileWriter.ts     Atomic JSON file writes
├── docs/                     This documentation
├── .env                      Local environment config (do not commit)
├── .env.example              Config template (safe to commit)
├── eslint.config.js          ESLint flat config
├── tsconfig.json             TypeScript compiler config
└── package.json
```
