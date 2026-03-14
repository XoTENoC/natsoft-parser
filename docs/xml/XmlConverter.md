# XmlConverter

**File:** `src/xml/XmlConverter.ts`

## Purpose

Provides static utility methods for converting XML DOM elements (from `@xmldom/xmldom`) into plain JavaScript objects, and for coercing raw XML attribute strings to their natural JavaScript types.

---

## Type: `JsonValue`

```typescript
type JsonValue = string | number | boolean | Record<string, unknown>;
```

Represents any value that can appear in the converted output — a scalar or a nested plain object. Arrays of `JsonValue` appear in practice when multiple sibling elements share the same tag name.

---

## Class: `XmlConverter`

All methods are `static` — no instance is required.

---

### Method: `convertValue(value)`

```typescript
static convertValue(value: string): JsonValue
```

Converts a raw XML attribute or text string to the most appropriate JavaScript type.

| Input | Output |
|---|---|
| Empty string | `""` (preserved as empty string) |
| `"true"` / `"false"` (case-insensitive) | `true` / `false` |
| Integer-looking string (e.g. `"42"`, `"-7"`) | `number` via `parseInt` |
| Float-looking string (e.g. `"1.234"`) | `number` via `parseFloat` |
| Anything else | Trimmed `string` |

---

### Method: `sanitizeFilename(name)`

```typescript
static sanitizeFilename(name: string): string
```

Replaces any character that is not alphanumeric, `-`, or `_` with `_`, then strips leading and trailing underscores. Used by `FileWriter` to derive safe filenames from XML tag names.

**Examples:**

| Input | Output |
|---|---|
| `"CompetitorList"` | `"CompetitorList"` |
| `"My Tag!"` | `"My_Tag"` |
| `"__foo__"` | `"foo"` |

---

### Method: `elementToObject(element)`

```typescript
static elementToObject(element: Element): JsonValue
```

Recursively converts an XML `Element` into a plain JavaScript object.

**Conversion rules:**

1. **Attributes** — each attribute becomes a key in the result object, with its value passed through `convertValue`.

2. **Child elements** — children are grouped by tag name:
   - A single child of a given tag is inlined directly as an object value.
   - Multiple children of the same tag become an array.

3. **Text content** — if an element has text content (after trimming):
   - With no attributes and no child elements → the text value is returned directly (via `convertValue`), not wrapped in an object.
   - With attributes or child elements → text is added under the key `"text"`.

4. **Empty leaf elements** — elements with no attributes, no children, and no text return `{}`.

**Example:**

```xml
<Position Line="1" Pos="1" Comp="42">
    <Detail Driv="All" LastTime="89.123" GapLeadTime="0"/>
</Position>
```

Becomes:

```json
{
    "Line": 1,
    "Pos": 1,
    "Comp": 42,
    "Detail": {
        "Driv": "All",
        "LastTime": 89.123,
        "GapLeadTime": 0
    }
}
```
