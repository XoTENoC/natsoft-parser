import throttle from "lodash/throttle";
import { FileWriter } from "./FileWriter.js";

/**
 * A single grid row to be submitted to Flowics.
 */
export interface GridRow {
	position: unknown;
	driverName: string;
	driverCode: string;
	teamName: string;
	teamCode: string;
	carNumber: string;
	sponsor: string;
	vehicle: string;
}

/**
 * A single leaderboard row to be submitted to Flowics.
 */
export interface LeaderboardRow {
	position: unknown;
	code: string;
	name: string;
	number: unknown;
	sponsor: unknown;
	lapTime: unknown;
	gap: unknown;
	tyreType: unknown;
	fastSec1Time: unknown;
	fastSec2Time: unknown;
	fastSec3Time: unknown;
	lastSec1Time: unknown;
	lastSec2Time: unknown;
	lastSec3Time: unknown;
	pitStops: unknown;
	pitStopTime: unknown;
	pitLaneFlag: unknown;
	pitLaneIn: unknown;
	pitLaneTime: unknown;
	speedTrap: unknown;
}

/** A Flowics API endpoint — token + URL pair. */
export interface FlowicsEndpoint {
	bearerToken: string;
	url: string;
}

/** Full configuration for the FlowicsClient. */
export interface FlowicsConfig {
	leaderboard: FlowicsEndpoint;
	grid: FlowicsEndpoint;
	pointsSeries: FlowicsEndpoint;
	pointsTeam: FlowicsEndpoint;
	competitorList: FlowicsEndpoint;
	counters: FlowicsEndpoint;
	/** When true, each payload is written to a JSON file in outputDir before sending. */
	debugMode: boolean;
	/** Directory used for debug output files. */
	outputDir: string;
	/** Minimum milliseconds between submissions per endpoint (default `5000`). */
	throttleMs?: number;
}

/**
 * Handles throttled HTTP submission of race data to the Flowics graphics platform.
 *
 * Six independent endpoints are supported: leaderboard, grid, points series, points team,
 * competitor list, and counters. Each has its own throttle. The counters throttle
 * runs at a shorter interval to keep timing data current.
 * When debug mode is enabled, every outbound payload is also written to disk.
 */
export class FlowicsClient {
	private readonly config: FlowicsConfig;
	private readonly submitLeaderboardThrottle: (rows: LeaderboardRow[]) => void;
	private readonly submitGridThrottle: (rows: GridRow[]) => void;
	private readonly submitPointsSeriesThrottle: (positions: unknown[]) => void;
	private readonly submitPointsTeamThrottle: (positions: unknown[]) => void;
	private readonly submitCompetitorListThrottle: (competitors: unknown[]) => void;
	private readonly submitCountersThrottle: (data: Record<string, unknown>) => void;

	/**
	 * @param config - Full Flowics configuration including endpoints and debug settings.
	 */
	constructor(config: FlowicsConfig) {
		this.config = config;
		const ms = config.throttleMs ?? 5000;
		const opts = { leading: true, trailing: true } as const;

		this.submitLeaderboardThrottle = throttle(
			(rows: LeaderboardRow[]) => this.doSubmitLeaderboard(rows),
			ms,
			opts,
		);
		this.submitGridThrottle = throttle(
			(rows: GridRow[]) => this.doSubmitGrid(rows),
			ms,
			opts,
		);
		this.submitPointsSeriesThrottle = throttle(
			(positions: unknown[]) => this.doSubmitPointsSeries(positions),
			ms,
			opts,
		);
		this.submitPointsTeamThrottle = throttle(
			(positions: unknown[]) => this.doSubmitPointsTeam(positions),
			ms,
			opts,
		);
		this.submitCompetitorListThrottle = throttle(
			(competitors: unknown[]) => this.doSubmitCompetitorList(competitors),
			ms,
			opts,
		);

		// Counters throttle is shorter because it carries live timing information.
		const counterTrottle = 1000;
		this.submitCountersThrottle = throttle(
			(data: Record<string, unknown>) => this.doSubmitCounters(data),
			counterTrottle,
			opts,
		);
	}

	/**
	 * Formats a raw gap-to-leader value into a human-readable string.
	 *
	 * - Returns `"LEADER"` only when position is 1 and gap is zero/empty.
	 * - Returns `"OUT"` for `"?"` or non-numeric values.
	 * - Formats seconds as `"+S.d"` or `"M:SS.d"` to one decimal place.
	 *
	 * @param gap - Raw gap value from the leaderboard detail.
	 * @param position - The competitor's position (only position 1 with zero gap is "LEADER").
	 * @returns A formatted gap string.
	 */
	/**
	 * Formats a lap time in seconds to `M:SS.d` format (one decimal place).
	 * Returns an empty string for null, undefined, empty, or non-numeric values.
	 *
	 * @param lapTime - Raw lap time value in seconds.
	 * @returns A formatted lap time string, e.g. `"1:32.4"`.
	 */
	private formatLapTime(lapTime: unknown): string {
		if (lapTime === null || lapTime === undefined || lapTime === "") return "";
		const seconds = Number(lapTime);
		if (isNaN(seconds) || seconds <= 0) return "";

		const totalSeconds = Math.floor(seconds);
		const tenths = Math.round((seconds - totalSeconds) * 10);
		const mins = Math.floor(totalSeconds / 60);
		const secs = (totalSeconds % 60).toString().padStart(2, "0");

		return `${mins}:${secs}.${tenths}`;
	}

	private formatGapTime(gap: unknown, position: unknown): string {
		const isFirst = Number(position) === 1;
		if (isFirst && (gap === 0 || gap === "0" || gap === null || gap === undefined || gap === "")) return "LEADER";
		if (gap === "?") return "OUT";

		const seconds = Number(gap);
		if (isNaN(seconds)) return "OUT";

		const totalSeconds = Math.floor(seconds);
		const tenths = Math.round((seconds - totalSeconds) * 10);

		if (seconds >= 60) {
			const mins = Math.floor(totalSeconds / 60);
			const secs = (totalSeconds % 60).toString().padStart(2, "0");
			return `+${mins}:${secs}.${tenths}`;
		}

		return `+${totalSeconds}.${tenths}`;
	}

	/**
	 * Posts `payload` to the given endpoint as JSON.
	 * If debug mode is on, writes the payload to `<debugName>.json` in the output directory first.
	 * Skips the HTTP call if the endpoint URL or token is empty.
	 *
	 * @param endpoint - The target Flowics endpoint.
	 * @param payload - The data to send.
	 * @param debugName - Filename stem used for the debug JSON file.
	 */
	private post(endpoint: FlowicsEndpoint, payload: unknown, debugName: string): void {
		if (this.config.debugMode) {
			FileWriter.writeJsonFile(this.config.outputDir, `flowics_debug_${debugName}`, payload);
		}

		if (!endpoint.url || !endpoint.bearerToken) return;

		fetch(endpoint.url, {
			method: "POST",
			headers: {
				authorization: `Bearer ${endpoint.bearerToken}`,
				"content-type": "application/json",
			},
			body: JSON.stringify(payload),
		})
			.then((res) => {
				if (res.ok) {
					console.log(`Flowics [${debugName}] sent: ${res.status}`);
				} else {
					console.error(`Flowics [${debugName}] error: ${res.status} ${res.statusText}`);
				}
			})
			.catch((err: Error) => console.error(`Flowics [${debugName}] fetch failed: ${err.message}`));
	}

	// ─── Leaderboard ───────────────────────────────────────────────────────────

	private doSubmitLeaderboard(rows: LeaderboardRow[]): void {
		const payload = {
			LeaderBoard: {
				positions: rows.map((row) => ({
					position: Number(row.position),
					code: row.code,
					name: row.name,
					number: row.number ?? null,
					sponsor: String(row.sponsor ?? ""),
					lapTime: row.lapTime != null ? Number(row.lapTime) : null,
					lapTimeDirty: this.formatLapTime(row.lapTime),
					gap: Number(row.gap),
					gapdirty: this.formatGapTime(row.gap, row.position),
					tyreType: String(row.tyreType ?? ""),
					fastSec1Time: row.fastSec1Time ?? null,
					fastSec2Time: row.fastSec2Time ?? null,
					fastSec3Time: row.fastSec3Time ?? null,
					lastSec1Time: row.lastSec1Time ?? null,
					lastSec2Time: row.lastSec2Time ?? null,
					lastSec3Time: row.lastSec3Time ?? null,
					pitStops: row.pitStops ?? null,
					pitStopTime: row.pitStopTime ?? null,
					pitLaneFlag: row.pitLaneFlag ?? null,
					pitLaneIn: row.pitLaneIn ?? null,
					pitLaneTime: row.pitLaneTime ?? null,
					speedTrap: row.speedTrap ?? null,
				})),
			},
		};
		this.post(this.config.leaderboard, payload, "leaderboard");
	}

	/**
	 * Submits leaderboard rows to Flowics, throttled to avoid excessive API calls.
	 *
	 * @param rows - The leaderboard rows to submit.
	 */
	submit(rows: LeaderboardRow[]): void {
		this.submitLeaderboardThrottle(rows);
	}

	// ─── Grid ──────────────────────────────────────────────────────────────────

	private doSubmitGrid(rows: GridRow[]): void {
		const payload = {
			Grid: {
				positions: rows.map((row) => ({
					position: Number(row.position),
					driverName: row.driverName,
					driverCode: row.driverCode,
					teamName: row.teamName,
					teamCode: row.teamCode,
					carNumber: row.carNumber,
					sponsor: row.sponsor,
					vehicle: row.vehicle
				})),
			},
		};
		this.post(this.config.grid, payload, "grid");
	}

	/**
	 * Submits grid rows to Flowics, throttled to avoid excessive API calls.
	 *
	 * @param rows - The grid rows to submit.
	 */
	submitGrid(rows: GridRow[]): void {
		this.submitGridThrottle(rows);
	}

	// ─── Points Series ─────────────────────────────────────────────────────────

	private doSubmitPointsSeries(positions: unknown[]): void {
		const payload = { PointsSeries: { positions } };
		this.post(this.config.pointsSeries, payload, "points_series");
	}

	/**
	 * Submits points series positions to Flowics, throttled.
	 *
	 * @param positions - Array of series position objects.
	 */
	submitPointsSeries(positions: unknown[]): void {
		this.submitPointsSeriesThrottle(positions);
	}

	// ─── Points Team ───────────────────────────────────────────────────────────

	private doSubmitPointsTeam(positions: unknown[]): void {
		const payload = { PointsTeam: { positions } };
		this.post(this.config.pointsTeam, payload, "points_team");
	}

	/**
	 * Submits points team positions to Flowics, throttled.
	 *
	 * @param positions - Array of team position objects.
	 */
	submitPointsTeam(positions: unknown[]): void {
		this.submitPointsTeamThrottle(positions);
	}

	// ─── Counters ──────────────────────────────────────────────────────────────

	private doSubmitCounters(data: Record<string, unknown>): void {
		const payload = { Counters: data };
		this.post(this.config.counters, payload, "counters");
	}

	/**
	 * Submits counter data to Flowics, throttled.
	 *
	 * @param data - The parsed Counters element object.
	 */
	submitCounters(data: Record<string, unknown>): void {
		this.submitCountersThrottle(data);
	}

	// ─── Competitor List ───────────────────────────────────────────────────────

	private doSubmitCompetitorList(competitors: unknown[]): void {
		const payload = { CompetitorList: { competitors } };
		this.post(this.config.competitorList, payload, "competitor_list");
	}

	/**
	 * Submits the competitor array to Flowics, throttled.
	 *
	 * @param competitors - Array of competitor objects.
	 */
	submitCompetitorList(competitors: unknown[]): void {
		this.submitCompetitorListThrottle(competitors);
	}
}
