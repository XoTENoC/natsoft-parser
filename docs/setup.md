# Setup Guide

## Overview

`natsoft-feed` is a Node.js/TypeScript client that connects to the Natsoft race timing system over TCP, parses the proprietary XML packet feed, maintains a live in-memory leaderboard, writes JSON output files, renders a terminal table, and pushes leaderboard data to Flowics for broadcast graphics.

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

| Variable               | Default                     | Description                                      |
|------------------------|-----------------------------|--------------------------------------------------|
| `NATSOFT_HOST`         | `natsoft.com.au`            | Hostname of the Natsoft timing server            |
| `NATSOFT_PORT`         | `8889`                      | TCP port of the Natsoft timing feed              |
| `OUTPUT_DIR`           | `natsoft_json`              | Directory where JSON output files are written    |
| `FLOWICS_BEARER_TOKEN` | _(required)_                | Bearer token for the Flowics datasource API      |
| `FLOWICS_URL`          | _(required)_                | Full Flowics datasource ingest URL               |

> **Important:** Never commit `.env` to version control. Only commit `.env.example`.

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

Runs the feed client directly with `tsx`. The process stays alive indefinitely, reconnecting after any connection failure.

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

On each update the feed client writes JSON files to the configured `OUTPUT_DIR` (default: `natsoft_json/`). Files are written atomically (via a `.tmp` rename) so external consumers never see a partial write.

| File                  | Contents                                                       |
|-----------------------|----------------------------------------------------------------|
| `Leaderboard.json`    | Current merged leaderboard state (positions + detail)          |
| `CompetitorList.json` | Full competitor and driver registry                            |
| `Meeting.json`        | Meeting metadata (name, date, type, discipline, etc.)          |
| _(others)_            | Any other document types broadcast by the timing system        |

> State is persisted to disk and restored on startup, so the leaderboard is immediately visible after a restart without waiting for the next full update from the feed.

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
│       ├── Display.ts        Terminal table renderer
│       ├── FlowicsClient.ts  Throttled HTTP submission to Flowics
│       └── FileWriter.ts     Atomic JSON file writes
├── Docs/                     This documentation
├── .env                      Local environment config (do not commit)
├── .env.example              Config template (safe to commit)
├── eslint.config.js          ESLint flat config
├── tsconfig.json             TypeScript compiler config
└── package.json
```
