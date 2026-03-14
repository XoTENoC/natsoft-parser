import type { LeaderboardRow } from "./FlowicsClient.js";

/**
 * Handles terminal rendering of the live leaderboard table.
 *
 * Receives pre-built, pre-sorted rows and renders them as a column-aligned table.
 * Has no knowledge of stores or external data sources.
 */
export class Display {
	/**
	 * Clears the terminal screen using the ANSI reset sequence.
	 */
	private clearConsole(): void {
		process.stdout.write("\x1Bc");
	}

	/**
	 * Renders a set of leaderboard rows to stdout as a formatted, column-aligned table.
	 *
	 * @param rows - Pre-built, pre-sorted leaderboard rows to display.
	 */
	print(rows: LeaderboardRow[]): void {
		this.clearConsole();

		const headers = ["Pos", "Code", "Driver", "Lap Time", "Gap To Leader", "Tyre"];
		const dataRows = rows.map((r) => [
			String(r.position ?? ""),
			r.code,
			r.name,
			String(r.lapTime ?? ""),
			String(r.gap ?? ""),
			String(r.tyreType ?? ""),
		]);

		const widths = headers.map((h) => h.length);
		for (const row of dataRows) {
			for (let i = 0; i < row.length; i++) {
				widths[i] = Math.max(widths[i], row[i].length);
			}
		}

		const printRow = (cells: string[]): void => {
			console.log(cells.map((c, i) => c.padEnd(widths[i])).join(" | "));
		};

		printRow(headers);
		console.log(widths.map((w) => "-".repeat(w)).join("-+-"));
		for (const row of dataRows) {
			printRow(row);
		}
	}
}
