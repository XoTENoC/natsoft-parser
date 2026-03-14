# BufferedReader

**File:** `src/net/BufferedReader.ts`

## Purpose

Wraps a Node.js `net.Socket` and provides a promise-based `readExact(n)` method that resolves with exactly `n` bytes. This abstracts away TCP fragmentation — callers can request a precise number of bytes and `await` the result without caring how many individual TCP segments were needed to deliver them.

---

## Why this is needed

TCP is a stream protocol. A single `socket.on('data')` event may deliver more or fewer bytes than a logical message boundary requires. The Natsoft protocol uses fixed-size headers followed by variable-length payloads, so the rest of the parsing layer needs to be able to request exactly 10 bytes (for a header) or exactly N bytes (for a payload) without writing fragmentation-handling logic everywhere.

`BufferedReader` solves this once, in one place.

---

## Class: `BufferedReader`

### Constructor

```typescript
constructor(socket: net.Socket)
```

Attaches listeners to the socket for `data`, `close`, and `error` events.

- `data` — appends incoming bytes to the internal buffer and flushes pending reads.
- `close` — stores a "socket closed" error and rejects any pending reads that cannot be satisfied from the remaining buffer.
- `error` — stores the socket error and rejects pending reads.

### Method: `readExact(size)`

```typescript
readExact(size: number): Promise<Buffer>
```

Returns a promise that resolves with a `Buffer` of exactly `size` bytes.

- If enough bytes are already in the buffer, the promise resolves synchronously on the next flush.
- If not enough bytes are available yet, the request is queued and resolved the next time a `data` event provides sufficient bytes.
- If the socket closes before `size` bytes arrive, the promise rejects with the close or error reason.

Reads are always fulfilled in the order they were requested (FIFO queue).

---

## Internal mechanics

### Buffer

An internal `Buffer` accumulates all incoming bytes. When `readExact` is satisfied, the consumed bytes are sliced off the front.

### Pending queue

Each `readExact` call pushes a `{ size, resolve, reject }` entry onto `this.pending`. The `flush()` method is called on every new data arrival and after any close/error. It works through the queue from the front, resolving reads as soon as sufficient bytes exist, or rejecting them if the socket has closed.

### flush()

```
while pending queue is not empty:
    if buffer.length >= head.size  → resolve, consume bytes, continue
    else if socket closed          → reject, continue
    else                           → break (wait for more data)
```

---

## Usage example

```typescript
import * as net from "net";
import { BufferedReader } from "./BufferedReader.js";

const socket = net.createConnection({ host: "example.com", port: 8889 });
const reader = new BufferedReader(socket);

socket.on("connect", async () => {
    const header = await reader.readExact(10);   // always exactly 10 bytes
    const payload = await reader.readExact(256); // always exactly 256 bytes
});
```
