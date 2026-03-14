/** A JSON-compatible scalar or nested object value. */
export type JsonValue = string | number | boolean | Record<string, unknown>;

/**
 * Utilities for converting XML DOM elements into plain JSON-compatible objects.
 */
export class XmlConverter {
	/**
	 * Converts a raw XML attribute string to the most appropriate JavaScript type.
	 * Empty strings are preserved; `"true"`/`"false"` become booleans;
	 * integer-looking strings become integers; otherwise parsed as float or left as string.
	 *
	 * @param value - The raw string to convert.
	 * @returns A `string`, `number`, or `boolean` as appropriate.
	 */
	static convertValue(value: string): JsonValue {
		const trimmed = value.trim();
		if (trimmed === "") return "";

		const lower = trimmed.toLowerCase();
		if (lower === "true") return true;
		if (lower === "false") return false;

		if (/^-?\d+$/.test(trimmed)) return parseInt(trimmed, 10);

		const float = parseFloat(trimmed);
		if (!isNaN(float)) return float;

		return trimmed;
	}

	/**
	 * Sanitizes a string for use as a filesystem filename by replacing any
	 * character that is not alphanumeric, `-`, or `_` with an underscore,
	 * then stripping leading/trailing underscores.
	 *
	 * @param name - The raw name to sanitize.
	 * @returns A filename-safe string.
	 */
	static sanitizeFilename(name: string): string {
		return name
			.split("")
			.map((ch) => (/[A-Za-z0-9\-_]/.test(ch) ? ch : "_"))
			.join("")
			.replace(/^_+|_+$/g, "");
	}

	/**
	 * Recursively converts an XML `Element` into a plain JavaScript object.
	 *
	 * - Attributes become top-level keys with converted values.
	 * - Child elements are grouped by tag name; a single child is inlined as an
	 *   object, multiple children of the same tag become an array.
	 * - Text content is added under the key `"text"` when present alongside attributes
	 *   or child elements.
	 *
	 * @param element - The DOM element to convert.
	 * @returns A plain JavaScript object representation of the element.
	 */
	static elementToObject(element: Element): JsonValue {
		const obj: Record<string, unknown> = {};

		const attrs = element.attributes;
		if (attrs) {
			for (let i = 0; i < attrs.length; i++) {
				const attr = attrs.item(i);
				if (attr) obj[attr.name] = XmlConverter.convertValue(attr.value);
			}
		}

		const childElements: Element[] = [];
		for (let i = 0; i < element.childNodes.length; i++) {
			const node = element.childNodes.item(i);
			if (node && node.nodeType === 1) {
				childElements.push(node as Element);
			}
		}

		const text = (element.textContent ?? "").trim();

		if (childElements.length === 0) {
			if (Object.keys(obj).length > 0) {
				if (text) obj["text"] = XmlConverter.convertValue(text);
				return obj;
			}
			return text ? XmlConverter.convertValue(text) : {};
		}

		const grouped: Record<string, JsonValue[]> = {};
		for (const child of childElements) {
			const tag = child.tagName ?? child.nodeName;
			if (!grouped[tag]) grouped[tag] = [];
			grouped[tag].push(XmlConverter.elementToObject(child));
		}

		for (const [tag, items] of Object.entries(grouped)) {
			obj[tag] = items.length === 1 ? items[0] : items;
		}

		if (text) obj["text"] = XmlConverter.convertValue(text);

		return obj;
	}
}
