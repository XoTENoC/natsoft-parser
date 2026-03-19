import { DOMParser } from "@xmldom/xmldom";
import { XmlConverter } from "./XmlConverter.js";
import { FileWriter } from "../output/FileWriter.js";
import { LeaderboardStore } from "../store/LeaderboardStore.js";
import { CompetitorStore } from "../store/CompetitorStore.js";
import { FlowicsClient, type LeaderboardRow, type GridRow } from "../output/FlowicsClient.js";
import type { FullRootPayload, NewChildPayload } from "../types.js";

/**
 * Parses incoming XML documents and dispatches them to the appropriate
 * store, file-writer, and Flowics handlers based on root tag and type attribute.
 */
export class DocumentProcessor {
	private readonly parser = new DOMParser();
	private readonly leaderboard: LeaderboardStore;
	private readonly competitors: CompetitorStore;
	private readonly flowics: FlowicsClient;
	private readonly outputDir: string;

	/**
	 * @param outputDir - Directory to write JSON output files into.
	 * @param leaderboard - The leaderboard store to update on incoming data.
	 * @param competitors - The competitor store to update on incoming data.
	 * @param flowics - The Flowics client for graphics data submission.
	 */
	constructor(
		outputDir: string,
		leaderboard: LeaderboardStore,
		competitors: CompetitorStore,
		flowics: FlowicsClient,
	) {
		this.outputDir = outputDir;
		this.leaderboard = leaderboard;
		this.competitors = competitors;
		this.flowics = flowics;
	}

	/**
	 * Produces a sortable key for a position value so that numeric positions
	 * are ordered before non-numeric ones (e.g. `"DNS"`, `"DNF"`).
	 *
	 * @param value - The raw position value from the leaderboard.
	 * @returns A `[numericBucket, paddedString]` tuple for consistent sorting.
	 */
	private sortKeyForPosition(value: unknown): [number, string] {
		const text = String(value ?? "").trim();
		if (/^\d+$/.test(text)) return [0, text.padStart(6, "0")];
		return [1, text];
	}

	/**
	 * Builds a sorted array of display rows from the current leaderboard and competitor stores.
	 *
	 * Resolves driver names and codes from the competitor store, falling back to the
	 * first listed driver for a competitor when a specific driver ID is not matched.
	 *
	 * @returns Sorted leaderboard rows ready for submission to Flowics.
	 */
	buildRows(): LeaderboardRow[] {
		const { competitorLookup, driverLookup } = this.competitors.buildLookups();
		const positions = this.leaderboard.getData().positions;

		const rows: LeaderboardRow[] = [];

		for (const entry of Object.values(positions)) {
			const attrs = entry.attributes;
			const detail = entry.detail["All"] ?? {};

			const compId = String(attrs.Comp ?? "").trim();
			const drivId = String(attrs.Driv ?? "").trim();

			let driverName = "";
			let driverCode = "";

			const driverInfo = driverLookup.get(`${compId}:${drivId}`);
			if (driverInfo) {
				driverName = driverInfo.name;
				driverCode = driverInfo.code;
			}

			const comp = competitorLookup.get(compId);

			// Fallback: use the first driver listed under the competitor
			if (!driverName || !driverCode) {
				if (comp) {
					const drivers = Array.isArray(comp.Driver)
						? comp.Driver
						: comp.Driver
							? [comp.Driver]
							: [];
					if (drivers.length > 0) {
						const d = drivers[0] as Record<string, unknown>;
						if (!driverName) driverName = String(d.Name ?? "");
						if (!driverCode) driverCode = String(d.Code ?? "");
					}
				}
			}

			rows.push({
				position: attrs.Pos,
				code: driverCode,
				name: driverName,
				number: comp?.Number,
				sponsor: comp?.Sponsor,
				lapTime: detail.LastTime,
				gap: detail.GapLeadTime,
				tyreType: detail.TyreType,
				fastSec1Time: detail.FastSec1Time,
				fastSec2Time: detail.FastSec2Time,
				fastSec3Time: detail.FastSec3Time,
				lastSec1Time: detail.LastSec1Time,
				lastSec2Time: detail.LastSec2Time,
				lastSec3Time: detail.LastSec3Time,
				pitStops: detail.PitStops,
				pitStopTime: detail.PitStopTime,
				pitLaneFlag: detail.PitLaneFlag,
				pitLaneIn: detail.PitLaneIn,
				pitLaneTime: detail.PitLaneTime,
				speedTrap: detail.SpeedTrap,
			});
		}

		rows.sort((a, b) => {
			const [an, at] = this.sortKeyForPosition(a.position);
			const [bn, bt] = this.sortKeyForPosition(b.position);
			if (an !== bn) return an - bn;
			return at.localeCompare(bt);
		});

		return rows;
	}

	/**
	 * Builds the current leaderboard rows and submits them to Flowics.
	 */
	renderLeaderboard(): void {
		const rows = this.buildRows();
		this.flowics.submit(rows);
	}

	/**
	 * Builds grid rows from a parsed Grid data object, enriching each entry with
	 * driver name/code and team name/code from the competitor store.
	 *
	 * @param positions - Array of grid position objects with `Line` and `Comp` fields.
	 * @returns Sorted grid rows ready for submission to Flowics.
	 */
	buildGridRows(positions: unknown[]): GridRow[] {
		const { competitorLookup, driverLookup } = this.competitors.buildLookups();

		const rows: GridRow[] = positions.map((pos) => {
			const p = pos as Record<string, unknown>;
			const line = p.Line ?? p.line;
			const compId = String(p.Comp ?? p.comp ?? "").trim();

			const comp = competitorLookup.get(compId);

			let driverName = "";
			let driverCode = "";

			// Use first listed driver for the competitor
			if (comp) {
				const drivers = Array.isArray(comp.Driver)
					? comp.Driver
					: comp.Driver
						? [comp.Driver]
						: [];
				if (drivers.length > 0) {
					const d = drivers[0] as Record<string, unknown>;
					driverName = String(d.Name ?? "");
					driverCode = String(d.Code ?? "");
				}
			}

			// Also check driverLookup in case a specific Driv attribute is present
			const drivId = String(p.Driv ?? "").trim();
			if (drivId) {
				const driverInfo = driverLookup.get(`${compId}:${drivId}`);
				if (driverInfo) {
					driverName = driverInfo.name;
					driverCode = driverInfo.code;
				}
			}

			return {
				position: line,
				driverName,
				driverCode,
				teamName: String(comp?.TeamName ?? ""),
				teamCode: String(comp?.TeamCode ?? ""),
				carNumber: String(comp?.Number ?? ""),
				sponsor: String(comp?.Sponsor ?? ""),
				vehicle: String(comp?.Vehicle ?? ""),
			};
		});

		rows.sort((a, b) => {
			const [an, at] = this.sortKeyForPosition(a.position);
			const [bn, bt] = this.sortKeyForPosition(b.position);
			if (an !== bn) return an - bn;
			return at.localeCompare(bt);
		});

		return rows;
	}

	/**
	 * Handles a `<Grid>` XML element, writes it to disk, builds enriched grid rows,
	 * and submits them to Flowics.
	 *
	 * @param element - The `<Grid>` XML element to process.
	 */
	private renderGrid(element: Element): void {
		const data = XmlConverter.elementToObject(element) as Record<string, unknown>;
		FileWriter.writeJsonFile(this.outputDir, "Grid", data);
		const positions = this.extractPositions(data);
		const rows = this.buildGridRows(positions);
		this.flowics.submitGrid(rows);
	}

	/**
	 * Handles a `Type="full"` root element by writing the entire element as a JSON file.
	 *
	 * @param root - The root XML element to save.
	 */
	private saveFullRoot(root: Element): void {
		const payload: FullRootPayload = {
			tag: root.tagName ?? root.nodeName,
			data: XmlConverter.elementToObject(root) as Record<string, unknown>,
		};
		FileWriter.writeJsonFile(this.outputDir, root.tagName ?? root.nodeName, payload);
		console.log(`Wrote full root: ${root.tagName ?? root.nodeName}.json`);
	}

	/**
	 * Normalises a Position field from a converted XML object into a flat array.
	 * The NATSOFT feed returns a single object when there is one position, or an
	 * array when there are many — this always returns an array.
	 *
	 * @param data - The converted XML object (e.g. the result of `elementToObject`).
	 * @returns An array of position objects, or an empty array if none found.
	 */
	private extractPositions(data: Record<string, unknown>): unknown[] {
		const pos = data["Position"];
		if (!pos) return [];
		return Array.isArray(pos) ? pos : [pos];
	}

	/**
	 * Handles a `<New>` root element by iterating its children and saving each
	 * as an individual JSON file. Special handling:
	 * - `Leaderboard` → updates the store and submits to Flowics.
	 * - `CompetitorList` → updates the competitor store and submits to Flowics.
	 * - `PointsSeries` / `PointsTeam` → submits position arrays to Flowics.
	 *
	 * @param root - The `<New>` root XML element.
	 */
	private saveNewChildren(root: Element): void {
		const rootMeta: Record<string, unknown> = {};
		const attrs = root.attributes;
		if (attrs) {
			for (let i = 0; i < attrs.length; i++) {
				const attr = attrs.item(i);
				if (attr) rootMeta[attr.name] = XmlConverter.convertValue(attr.value);
			}
		}

		for (let i = 0; i < root.childNodes.length; i++) {
			const node = root.childNodes.item(i);
			if (!node || node.nodeType !== 1) continue;
			const child = node as Element;
			const tag = child.tagName ?? child.nodeName;

			if (tag === "Leaderboard") {
				this.leaderboard.update(child);
				FileWriter.writeJsonFile(this.outputDir, "Leaderboard", this.leaderboard.getData());
				this.renderLeaderboard();
				continue;
			}

			if (tag === "Grid") {
				this.renderGrid(child);
				continue;
			}

			if (tag === "CompetitorList") {
				const data = XmlConverter.elementToObject(child) as Record<string, unknown>;
				this.competitors.setData(data);
				const competitors = data["Competitor"];
				this.flowics.submitCompetitorList(
					Array.isArray(competitors) ? competitors : competitors ? [competitors] : [],
				);
				const payload: NewChildPayload = {
					tag,
					root_tag: root.tagName ?? root.nodeName,
					root_meta: rootMeta,
					data,
				};
				FileWriter.writeJsonFile(this.outputDir, tag, payload);
				console.log(`Wrote from New: ${tag}.json`);
				continue;
			}

			const data = XmlConverter.elementToObject(child) as Record<string, unknown>;

			if (tag === "PointsSeries") {
				this.flowics.submitPointsSeries(this.extractPositions(data));
			} else if (tag === "PointsTeam") {
				this.flowics.submitPointsTeam(this.extractPositions(data));
			}

			const payload: NewChildPayload = {
				tag,
				root_tag: root.tagName ?? root.nodeName,
				root_meta: rootMeta,
				data,
			};
			FileWriter.writeJsonFile(this.outputDir, tag, payload);
			console.log(`Wrote from New: ${tag}.json`);
		}
	}

	/**
	 * Handles a `<Counters>` root element, writing a JSON file only when
	 * the counter type is `Time`, `Laps`, or `Elapsed`.
	 *
	 * @param root - The `<Counters>` root XML element.
	 */
	private handleCounters(root: Element): void {
		const counterType = root.getAttribute("Type") ?? "";
		const relevant = ["time", "laps", "elapsed"];
		if (!relevant.includes(counterType.toLowerCase())) return;

		const data = XmlConverter.elementToObject(root) as Record<string, unknown>;
		const payload: FullRootPayload = { tag: "Counters", data };
		FileWriter.writeJsonFile(this.outputDir, "Counters", payload);
		console.log(`Wrote Counters.json (Type=${counterType})`);
		this.flowics.submitCounters(data);
	}

	/**
	 * Handles a `<Status>` or `<Heartbeat>` root element by writing a JSON file.
	 * If the element's `Status` attribute is `"Ended"`, the process exits cleanly.
	 *
	 * @param root - The `<Status>` or `<Heartbeat>` root XML element.
	 */
	private handleStatusOrHeartbeat(root: Element): void {
		const tag = root.tagName ?? root.nodeName;
		const status = root.getAttribute("Status") ?? "";

		const payload: FullRootPayload = {
			tag,
			data: XmlConverter.elementToObject(root) as Record<string, unknown>,
		};
		FileWriter.writeJsonFile(this.outputDir, tag, payload);
		console.log(`Wrote ${tag}.json (Status=${status})`);

		if (status === "Ended") {
			console.log(`Status=Ended received from <${tag}>. Stopping.`);
			process.exit(0);
		}
	}

	/**
	 * Parses a complete XML document string and routes it to the correct handler.
	 *
	 * Routing logic:
	 * - Root tag `Leaderboard` → update leaderboard store and re-render.
	 * - Root `Type="full"` → save full root JSON (also captures `CompetitorList`).
	 * - Root tag `New` → dispatch each child element individually.
	 * - Root tag `Counters` → save JSON if Type is Time, Laps, or Elapsed.
	 * - Root tag `Status` or `Heartbeat` → save JSON; exit if Status=Ended.
	 * - Anything else → ignored.
	 *
	 * @param xmlText - The raw XML string to process.
	 */
	process(xmlText: string): void {
		const doc = this.parser.parseFromString(xmlText, "text/xml");
		const root = doc.documentElement;
		if (!root) return;

		const rootTag = root.tagName ?? root.nodeName;
		const rootType = (root.getAttribute("Type") ?? "").toLowerCase();

		if (rootTag === "Leaderboard") {
			this.leaderboard.update(root);
			FileWriter.writeJsonFile(this.outputDir, "Leaderboard", this.leaderboard.getData());
			this.renderLeaderboard();
			return;
		}

		if (rootType === "full") {
			if (rootTag === "CompetitorList") {
				const data = XmlConverter.elementToObject(root) as Record<string, unknown>;
				this.competitors.setData(data);
				const competitors = data["Competitor"];
				this.flowics.submitCompetitorList(
					Array.isArray(competitors) ? competitors : competitors ? [competitors] : [],
				);
			}
			this.saveFullRoot(root);
			return;
		}

		if (rootTag === "New") {
			this.saveNewChildren(root);
			return;
		}

		if (rootTag === "Grid") {
			this.renderGrid(root);
			return;
		}

		if (rootTag === "PointsSeries" || rootTag === "PointsTeam") {
			const data = XmlConverter.elementToObject(root) as Record<string, unknown>;
			this.saveFullRoot(root);
			if (rootTag === "PointsSeries") {
				this.flowics.submitPointsSeries(this.extractPositions(data));
			} else {
				this.flowics.submitPointsTeam(this.extractPositions(data));
			}
			return;
		}

		if (rootTag === "Counters") {
			this.handleCounters(root);
			return;
		}

		if (rootTag === "Status" || rootTag === "Heartbeat") {
			this.handleStatusOrHeartbeat(root);
			return;
		}

		// All other document types are intentionally ignored
	}
}
