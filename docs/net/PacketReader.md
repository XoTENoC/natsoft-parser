# PacketReader

**File:** `src/net/PacketReader.ts`

## Purpose

Reads the Natsoft binary packet framing layer and reassembles one or more sequential packets into a complete UTF-8 XML document string. Also exports `PacketError` for distinguishing protocol errors from general I/O errors.

---

## The Natsoft packet protocol

Each XML document is transmitted as one or more consecutive packets. A packet consists of:

```
┌────────────────────────────────────────────────────┐
│  Header (10 bytes, fixed)                          │
│  ┌─────┬─────────────┬──────────┬──────────┐       │
│  │ 0-2 │    3-7      │    8     │    9     │       │
│  │ !@# │ length(5ch) │ prev ID  │ next ID  │       │
│  └─────┴─────────────┴──────────┴──────────┘       │
│  Payload (variable, length declared in header)     │
└────────────────────────────────────────────────────┘
```

| Field | Description |
|---|---|
| Bytes 0–2 | Magic bytes `!@#` — validates that the stream is aligned correctly |
| Bytes 3–7 | ASCII decimal payload length, zero-padded to 5 characters (e.g. `00142`) |
| Byte 8 | Previous packet ID. `=` means this is the first packet in a document |
| Byte 9 | Next packet ID. `=` means this is the last packet in a document |

### Packet ID sequence

Packet IDs cycle through upper then lower case letters:

```
A B C ... Z a b c ... z A B C ...
```

Each document starts with a packet whose `prevId = '='` and `nextId` is either `'='` (single-packet document) or `'A'` (first of many). Subsequent packets chain: the current packet's `nextId` must equal the next expected ID in the sequence.

---

## Class: `PacketReader`

All methods are `static` — no instance is required.

### Method: `nextPacketId(id)`

```typescript
static nextPacketId(id: string): string
```

Returns the next packet ID character in the sequence. Wraps from `'Z'` to `'a'` and from `'z'` back to `'A'`.

### Method: `readPacket(reader)`

```typescript
static async readPacket(reader: BufferedReader): Promise<[string, string, Buffer]>
```

Reads one complete packet from the stream.

1. Reads exactly 10 bytes for the header.
2. Validates the `!@#` magic.
3. Parses the 5-character ASCII payload length.
4. Reads exactly that many payload bytes.
5. Returns `[prevId, nextId, payload]`.

Throws `PacketError` if the magic is wrong or the length is not a valid number.

### Method: `readXmlDocument(reader)`

```typescript
static async readXmlDocument(reader: BufferedReader): Promise<string>
```

Reads one or more consecutive packets and concatenates their payloads into a complete XML document.

**Algorithm:**

1. Initialise: `expectedPrev = '='`, `expectedCurrentId = 'A'`.
2. Read a packet. Assert `prevId === expectedPrev`.
3. Append the payload to the accumulation buffer.
4. If `nextId === '='` → document is complete, stop.
5. Otherwise verify `nextId === nextPacketId(currentId)`, advance IDs, and loop.
6. Concatenate all payload buffers. Decode as UTF-8 (fall back to latin-1 on error).

Throws `PacketError` if the packet chain is broken (wrong `prevId` or unexpected `nextId`).

---

## Class: `PacketError`

```typescript
export class PacketError extends Error {}
```

Thrown exclusively for protocol-level framing violations. `FeedClient` catches this (alongside general I/O errors from `BufferedReader`) and triggers a reconnect.

---

## Multi-packet example

A 3-packet document looks like this:

```
Packet 1: prevId='=' nextId='A'  payload=<part 1>
Packet 2: prevId='A' nextId='B'  payload=<part 2>
Packet 3: prevId='B' nextId='='  payload=<part 3>

Result: Buffer.concat([part1, part2, part3]).toString("utf8")
```
