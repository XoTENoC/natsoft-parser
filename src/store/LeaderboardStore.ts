import { XmlConverter } from "../xml/XmlConverter.js";

/**
 * A single position entry in the leaderboard, holding position-level attributes
 * and a map of Detail records keyed by driver identifier (typically `"All"`).
 */
export interface PositionEntry {
	attributes: Record<string, unknown>;
	/** Keyed by `Detail.Driv` value, typically `"All"`. */
	detail: Record<string, Record<string, unknown>>;
}

/**
 * The full serialisable leaderboard state, mirroring the on-disk JSON structure.
 */
export interface LeaderboardStoreData {
	tag: string;
	attributes: Record<string, unknown>;
	positions: Record<string, PositionEntry>;
}

/**
 * Maintains the in-memory leaderboard state and applies full or partial XML updates.
 *
 * On `Type="full"` updates all existing positions are cleared before rebuilding.
 * On `Type="part"` updates incoming positions are merged by `Line` number.
 */
export class LeaderboardStore {
	private data: LeaderboardStoreData = {
		tag: "Leaderboard",
		attributes: {},
		positions: {},
	};

	/**
	 * Returns a reference to the current leaderboard state.
	 */
	getData(): LeaderboardStoreData {
		return this.data;
	}

	/**
	 * Replaces the entire store with previously persisted state loaded from disk.
	 *
	 * @param saved - A previously serialised {@link LeaderboardStoreData} object.
	 */
	loadFromDisk(saved: LeaderboardStoreData): void {
		this.data = saved;
	}

	/**
	 * Returns `true` if the store contains at least one position entry.
	 */
	hasPositions(): boolean {
		return Object.keys(this.data.positions).length > 0;
	}

	/**
	 * Extracts all attributes from a DOM element into a plain object,
	 * converting each value via {@link XmlConverter.convertValue}.
	 *
	 * @param element - The element whose attributes to extract.
	 */
	private getElementAttributes(element: Element): Record<string, unknown> {
		const result: Record<string, unknown> = {};
		const attrs = element.attributes;
		if (attrs) {
			for (let i = 0; i < attrs.length; i++) {
				const attr = attrs.item(i);
				if (attr) result[attr.name] = XmlConverter.convertValue(attr.value);
			}
		}
		return result;
	}

	/**
	 * Applies a Leaderboard XML element onto the in-memory store.
	 *
	 * - `Type="full"`: clears all positions then rebuilds from the element's children.
	 * - `Type="part"`: merges by `Line`, updating position attributes and Detail entries.
	 *
	 * @param element - The `<Leaderboard>` XML element to apply.
	 */
	update(element: Element): void {
		const recordType = (element.getAttribute("Type") ?? "").toLowerCase();

		Object.assign(this.data.attributes, this.getElementAttributes(element));

		if (recordType === "full") {
			this.data.positions = {};
		}

		for (let i = 0; i < element.childNodes.length; i++) {
			const node = element.childNodes.item(i);
			if (!node || node.nodeType !== 1) continue;
			const posEl = node as Element;
			if ((posEl.tagName ?? posEl.nodeName) !== "Position") continue;

			const posAttrs = this.getElementAttributes(posEl);
			const line = String(posAttrs.Line ?? "");
			if (!line) continue;

			if (!this.data.positions[line]) {
				this.data.positions[line] = { attributes: {}, detail: {} };
			}

			const entry = this.data.positions[line];
			Object.assign(entry.attributes, posAttrs);

			for (let j = 0; j < posEl.childNodes.length; j++) {
				const detailNode = posEl.childNodes.item(j);
				if (!detailNode || detailNode.nodeType !== 1) continue;
				const detailEl = detailNode as Element;
				if ((detailEl.tagName ?? detailEl.nodeName) !== "Detail") continue;

				const detailAttrs = this.getElementAttributes(detailEl);
				const detailKey = String(detailAttrs.Driv ?? "All");

				if (!entry.detail[detailKey]) {
					entry.detail[detailKey] = {};
				}
				Object.assign(entry.detail[detailKey], detailAttrs);
			}
		}
	}
}
