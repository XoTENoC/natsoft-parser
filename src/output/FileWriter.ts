import * as fs from "fs";
import * as path from "path";
import { XmlConverter } from "../xml/XmlConverter.js";

/**
 * Handles atomic JSON file writes to a configurable output directory.
 *
 * Files are written to a `.tmp` path first, then renamed into place
 * to avoid partial reads by external consumers.
 */
export class FileWriter {
	/**
	 * Serialises `data` as formatted JSON and writes it atomically to `<outputDir>/<tagName>.json`.
	 * The output directory is created if it does not already exist.
	 *
	 * @param outputDir - Directory to write the file into.
	 * @param tagName - Used as the base filename (sanitized before use).
	 * @param data - The data to serialise as JSON.
	 */
	static writeJsonFile(outputDir: string, tagName: string, data: unknown): void {
		fs.mkdirSync(outputDir, { recursive: true });
		const filename = `${XmlConverter.sanitizeFilename(tagName)}.json`;
		const filePath = path.join(outputDir, filename);
		const tmpPath = filePath + ".tmp";

		fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), "utf8");
		fs.renameSync(tmpPath, filePath);
	}
}
