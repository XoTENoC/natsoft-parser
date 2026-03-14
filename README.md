# Natsoft Parser

A live race timing feed client for the [Natsoft](https://natsoft.com.au) timing system. Connects to the Natsoft TCP feed, parses the proprietary XML packet protocol, maintains a live in-memory leaderboard, writes JSON output files, renders a terminal table, and pushes data to [Flowics](https://flowics.com) for broadcast graphics.

---

## Quick start

```bash
# Install dependencies
npm install

# Copy and configure environment
cp .env.example .env
# Edit .env with your Flowics credentials

# Run in development (live reload)
npm run dev

# Run in production
npm start
```

---

## Configuration

All configuration is via `.env`. Copy `.env.example` to get started.

| Variable               | Default          | Description                          |
|------------------------|------------------|--------------------------------------|
| `NATSOFT_HOST`         | `natsoft.com.au` | Natsoft feed hostname                |
| `NATSOFT_PORT`         | `8889`           | Natsoft feed TCP port                |
| `OUTPUT_DIR`           | `natsoft_json`   | Directory for JSON output files      |
| `FLOWICS_BEARER_TOKEN` | —                | Flowics API bearer token             |
| `FLOWICS_URL`          | —                | Flowics datasource ingest URL        |

---

## Scripts

| Command         | Description                                      |
|-----------------|--------------------------------------------------|
| `npm run dev`   | Run with live reload (`tsx watch`)               |
| `npm start`     | Run once (`tsx`)                                 |
| `npm run build` | Compile TypeScript to `dist/`                    |
| `npm run lint`  | Lint with ESLint (tabs, double quotes, semicolons)|

---

## Project structure

```
src/
├── index.ts              Entry point
├── types.ts              Natsoft protocol type definitions
├── net/
│   ├── BufferedReader.ts TCP byte reader
│   ├── PacketReader.ts   Packet framing & XML reassembly
│   └── FeedClient.ts     Connection management & read loop
├── xml/
│   ├── XmlConverter.ts   XML → JS object conversion
│   └── DocumentProcessor.ts  Routing, row building, orchestration
├── store/
│   ├── LeaderboardStore.ts   In-memory leaderboard state
│   └── CompetitorStore.ts    Competitor & driver lookups
└── output/
    ├── Display.ts        Terminal table renderer
    ├── FlowicsClient.ts  Throttled Flowics HTTP submissions
    └── FileWriter.ts     Atomic JSON file writes
```

---

## Documentation

Full documentation is in the [`docs/`](./docs/index.md) folder.

| Document | Description |
|---|---|
| [Setup guide](./docs/setup.md) | Full installation and configuration reference |
| [Architecture](./docs/architecture.md) | Data flow, module map, and protocol reference |
| [Module docs](./docs/index.md) | Per-file documentation for every class and method |
