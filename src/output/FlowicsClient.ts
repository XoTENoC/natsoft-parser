import throttle from "lodash/throttle";
import { FileWriter } from "./FileWriter.js";

/**
 * A single leaderboard row to be submitted to Flowics.
 */
export interface LeaderboardRow {
	position: unknown;
	code: string;
	name: string;
	lapTime: unknown;
	gap: unknown;
	tyreType: unknown;
}

/** A Flowics API endpoint — token + URL pair. */
export interface FlowicsEndpoint {
	bearerToken: string;
	url: string;
}

/** Full configuration for the FlowicsClient. */
export interface FlowicsConfig {
	leaderboard: FlowicsEndpoint;
	pointsSeries: FlowicsEndpoint;
	pointsTeam: FlowicsEndpoint;
	competitorList: FlowicsEndpoint;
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
 * Three independent endpoints are supported: leaderboard, points series, and points team.
 * When debug mode is enabled, every outbound payload is also written to disk.
 */
export class FlowicsClient {
	private readonly config: FlowicsConfig;
	private readonly submitLeaderboardThrottle: (rows: LeaderboardRow[]) => void;
	private readonly submitPointsSeriesThrottle: (positions: unknown[]) => void;
	private readonly submitPointsTeamThrottle: (positions: unknown[]) => void;
	private readonly submitCompetitorListThrottle: (competitors: unknown[]) => void;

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
	}

	/**
	 * Formats a raw gap-to-leader value into a human-readable string.
	 *
	 * - Returns `"LEADER"` for zero, empty, `null`, or `undefined`.
	 * - Returns `"OUT"` for `"?"` or non-numeric values.
	 * - Formats seconds as `"S.mmm"` or `"M:SS.mmm"` for values ≥ 60 seconds.
	 *
	 * @param gap - Raw gap value from the leaderboard detail.
	 * @returns A formatted gap string.
	 */
	private formatGapTime(gap: unknown): string {
		if (gap === 0 || gap === "0" || gap === null || gap === undefined || gap === "") return "LEADER";
		if (gap === "?") return "OUT";

		const seconds = Number(gap);
		if (isNaN(seconds)) return "OUT";

		const totalSeconds = Math.floor(seconds);
		const ms = Math.round((seconds - totalSeconds) * 1000).toString().padStart(3, "0");

		if (seconds >= 60) {
			const mins = Math.floor(totalSeconds / 60);
			const secs = (totalSeconds % 60).toString().padStart(2, "0");
			return `${mins}:${secs}.${ms}`;
		}

		return `${totalSeconds}.${ms}`;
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
				if (!res.ok) console.error(`Flowics [${debugName}] error: ${res.status} ${res.statusText}`);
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
					lapTime: String(row.lapTime ?? ""),
					gap: this.formatGapTime(row.gap),
					tyreType: String(row.tyreType ?? ""),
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
