/**
 * Resolved driver display name and abbreviated code.
 */
export interface DriverInfo {
	name: string;
	code: string;
}

/**
 * The result of building lookup maps from a CompetitorList.
 */
export interface CompetitorLookups {
	competitorLookup: Map<string, Record<string, unknown>>;
	driverLookup: Map<string, DriverInfo>;
}

/**
 * Holds the CompetitorList payload and provides driver/competitor lookup maps.
 */
export class CompetitorStore {
	private data: Record<string, unknown> | undefined;

	/**
	 * Stores a new CompetitorList data object, replacing any previously held data.
	 *
	 * @param data - The parsed CompetitorList payload.
	 */
	setData(data: Record<string, unknown>): void {
		this.data = data;
	}

	/**
	 * Returns the raw CompetitorList data, or `undefined` if none has been loaded.
	 */
	getData(): Record<string, unknown> | undefined {
		return this.data;
	}

	/**
	 * Wraps a value in an array if it is not already one.
	 * Returns an empty array for `null` or `undefined`.
	 *
	 * @param val - A single item, array, `null`, or `undefined`.
	 */
	private ensureArray<T>(val: T | T[] | null | undefined): T[] {
		if (val == null) return [];
		return Array.isArray(val) ? val : [val];
	}

	/**
	 * Builds competitor and driver lookup maps from the stored CompetitorList data.
	 *
	 * - `competitorLookup` is keyed by competitor ID string.
	 * - `driverLookup` is keyed by `"<compId>:<drivId>"`.
	 *
	 * @returns Both lookup maps. Both maps are empty if no data has been loaded.
	 */
	buildLookups(): CompetitorLookups {
		const competitorLookup = new Map<string, Record<string, unknown>>();
		const driverLookup = new Map<string, DriverInfo>();

		if (!this.data) return { competitorLookup, driverLookup };

		const competitors = this.ensureArray(this.data.Competitor as Record<string, unknown> | undefined);

		for (const competitor of competitors) {
			const comp = competitor as Record<string, unknown>;
			const compId = String(comp.ID ?? "").trim();
			if (!compId) continue;

			competitorLookup.set(compId, comp);

			const drivers = this.ensureArray(comp.Driver as Record<string, unknown> | undefined);

			for (const driverEntry of drivers) {
				const driver = driverEntry as Record<string, unknown>;
				const drivId = String(driver.ID ?? "").trim();
				if (!drivId) continue;

				driverLookup.set(`${compId}:${drivId}`, {
					name: String(driver.Name ?? ""),
					code: String(driver.Code ?? ""),
				});
			}
		}

		return { competitorLookup, driverLookup };
	}
}
