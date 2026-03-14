# FileWriter

**File:** `src/output/FileWriter.ts`

## Purpose

Writes JSON data files to disk atomically. All methods are static — no instance is needed.

---

## Class: `FileWriter`

### Method: `writeJsonFile(outputDir, tagName, data)`

```typescript
static writeJsonFile(outputDir: string, tagName: string, data: unknown): void
```

Serialises `data` as pretty-printed JSON and writes it to `<outputDir>/<sanitizedTagName>.json`.

| Parameter | Description |
|---|---|
| `outputDir` | Target directory. Created recursively if it does not exist |
| `tagName` | Used as the base filename — passed through `XmlConverter.sanitizeFilename()` before use |
| `data` | Any JSON-serialisable value |

---

## Atomic write strategy

Files are never written directly to their final path. Instead:

1. Data is written to `<filePath>.tmp`.
2. The `.tmp` file is atomically renamed to `<filePath>`.

On Linux and macOS, `fs.renameSync` within the same filesystem is an atomic operation at the OS level. This means any external process reading the file will see either the previous complete version or the new complete version — never a partial write.

This is important because other tools (e.g. graphics software, web servers) may be reading these files continuously.

---

## Filename sanitization

Tag names from the Natsoft feed are used directly as filenames. `XmlConverter.sanitizeFilename()` replaces any character that is not alphanumeric, `-`, or `_` with `_` and strips leading/trailing underscores.

In practice all Natsoft tag names (`Leaderboard`, `CompetitorList`, `Meeting`, `Track`, etc.) are already safe, so sanitization is a defensive measure.

---

## Files written

| Filename | Written when |
|---|---|
| `Leaderboard.json` | Every leaderboard update (full or partial) |
| `CompetitorList.json` | On receipt of a CompetitorList document |
| `Meeting.json` | On receipt of a full Meeting document |
| `Track.json` | On receipt of a full Track document |
| `Event.json` | On receipt of a full Event document |
| `Counters.json` | On receipt of a Counters update via `<New>` |
| `Status.json` | On receipt of a Status update via `<New>` |
| _(tag name)_`.json` | For any other document type received |
