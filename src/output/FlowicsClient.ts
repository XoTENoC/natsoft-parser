import throttle from "lodash/throttle";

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

/**
 * Handles throttled HTTP submission of leaderboard data to the Flowics graphics platform.
 *
 * Submissions are throttled so that rapid leaderboard updates do not overwhelm the API.
 * Both the leading and trailing edges of the throttle window are fired.
 */
export class FlowicsClient {
	private readonly bearerToken: string;
	private readonly url: string;
	private readonly submitThrottle: (rows: LeaderboardRow[]) => void;

	/**
	 * @param bearerToken - Flowics API bearer token.
	 * @param url - Flowics datasource ingest URL.
	 * @param throttleMs - Minimum milliseconds between submissions (default `5000`).
	 */
	constructor(bearerToken: string, url: string, throttleMs = 5000) {
		this.bearerToken = bearerToken;
		this.url = url;
		this.submitThrottle = throttle(
			(rows: LeaderboardRow[]) => this.doSubmit(rows),
			throttleMs,
			{ leading: true, trailing: true },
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
	 * Performs the actual HTTP POST to the Flowics ingest endpoint.
	 *
	 * @param rows - The leaderboard rows to submit.
	 */
	private doSubmit(rows: LeaderboardRow[]): void {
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

		fetch(this.url, {
			method: "POST",
			headers: {
				authorization: `Bearer ${this.bearerToken}`,
				"content-type": "application/json",
			},
			body: JSON.stringify(payload),
		})
			.then((res) => {
				if (!res.ok) console.error(`Flowics error: ${res.status} ${res.statusText}`);
			})
			.catch((err: Error) => console.error(`Flowics fetch failed: ${err.message}`));
	}

	/**
	 * Submits leaderboard rows to Flowics, throttled to avoid excessive API calls.
	 *
	 * @param rows - The leaderboard rows to submit.
	 */
	submit(rows: LeaderboardRow[]): void {
		this.submitThrottle(rows);
	}
}
