# Display

**File:** `src/output/Display.ts`

## Purpose

Renders a live leaderboard table to the terminal. Accepts pre-built, pre-sorted `LeaderboardRow[]` data and has no knowledge of stores, the feed, or Flowics. It is a pure output component.

---

## Class: `Display`

### Constructor

```typescript
constructor()
```

No dependencies. The class is entirely self-contained.

---

### Method: `print(rows)`

```typescript
print(rows: LeaderboardRow[]): void
```

Clears the terminal and renders the leaderboard as a column-aligned table.

**Columns:**

| Column | Source field | Description |
|---|---|---|
| `Pos` | `row.position` | Race position (numeric or status string) |
| `Code` | `row.code` | Driver 3-letter code |
| `Driver` | `row.name` | Driver full name |
| `Lap Time` | `row.lapTime` | Last lap time in seconds |
| `Gap To Leader` | `row.gap` | Raw gap value (formatted by Flowics) |
| `Tyre` | `row.tyreType` | Tyre compound (`Hardest`, `Softest`, `Wet`, or empty) |

**Rendering:**
- Column widths are calculated dynamically from the actual data to ensure nothing is truncated.
- Each row is left-padded to the column width.
- Columns are separated by ` | `.
- A separator line of `-` and `-+-` is printed between the header and data rows.

**Example output:**

```
Pos | Code | Driver          | Lap Time | Gap To Leader | Tyre
----+------+-----------------+----------+---------------+--------
1   | SMI  | John Smith      | 89.123   | 0             | Softest
2   | DOE  | Jane Doe        | 89.456   | 0.333         | Hardest
3   | BRO  | Bob Brown       | 90.001   | 0.878         | Softest
DNS | JON  | Alice Jones     |          |               |
```

---

## Design note

`Display` deliberately knows nothing about where rows come from or what happens to them after rendering. Row building and sorting live in `DocumentProcessor.buildRows()`. Flowics submission is called separately by `DocumentProcessor.renderLeaderboard()`. This keeps `Display` easily testable and replaceable.
