# FeedClient

**File:** `src/net/FeedClient.ts`

## Purpose

Manages the lifecycle of the TCP connection to the Natsoft timing feed. Opens the connection, drives the async packet read loop, and schedules reconnects after any failure.

---

## Class: `FeedClient`

### Constructor

```typescript
constructor(
    host: string,
    port: number,
    outputDir: string,
    processor: DocumentProcessor,
)
```

| Parameter | Description |
|---|---|
| `host` | Natsoft feed hostname (e.g. `natsoft.com.au`) |
| `port` | Natsoft feed TCP port (e.g. `8889`) |
| `outputDir` | Directory to write output files into |
| `processor` | The document processor — called for every incoming XML document |

---

### Method: `run()`

```typescript
run(): void
```

The main entry point. Performs two steps in order:

1. Creates the `outputDir` directory (recursively, no-op if it already exists).
2. Calls `connect()` to open the TCP connection.

---

### Private method: `connect()`

```typescript
private connect(): void
```

Opens a TCP connection using `net.createConnection` with no idle timeout (`socket.setTimeout(0)`).

On `connect`, starts the `loop()` async function:

```
loop():
    while true:
        xmlText = await PacketReader.readXmlDocument(reader)
        processor.process(xmlText)
    on error:
        socket.destroy()
        setTimeout(connect, 2000)  // reconnect after 2 seconds
```

Socket `error` events are also caught and logged (they do not trigger reconnect directly — the `close` event from `BufferedReader` causes the loop to throw and the timeout to be scheduled).

---

## Reconnection behaviour

| Condition | Behaviour |
|---|---|
| TCP disconnect | `BufferedReader` rejects next `readExact`, loop catches error, reconnects in 2s |
| Packet framing error (`PacketError`) | Same — loop catches error, reconnects in 2s |
| Socket error event | Logged to stderr; reconnect is triggered via the close path |

In-memory state (leaderboard, competitors) is preserved across reconnects. The feed will send a full leaderboard update after reconnection, which will overwrite the in-memory state cleanly.
