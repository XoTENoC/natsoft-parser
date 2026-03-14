import * as net from "net";
import * as fs from "fs";
import * as path from "path";
import { BufferedReader } from "./BufferedReader.js";
import { PacketReader } from "./PacketReader.js";
import { DocumentProcessor } from "../xml/DocumentProcessor.js";
import { LeaderboardStore, type LeaderboardStoreData } from "../store/LeaderboardStore.js";
import { CompetitorStore } from "../store/CompetitorStore.js";

/**
 * Manages the TCP connection to the Natsoft timing feed and drives the packet read loop.
 *
 * On start, previously persisted state is restored from disk so the leaderboard
 * is immediately available without waiting for the next full update from the feed.
 * The connection automatically reconnects after 2 seconds on any error.
 */
export class FeedClient {
	private readonly host: string;
	private readonly port: number;
	private readonly outputDir: string;
	private readonly leaderboard: LeaderboardStore;
	private readonly competitors: CompetitorStore;
	private readonly processor: DocumentProcessor;

	/**
	 * @param host - Natsoft feed hostname.
	 * @param port - Natsoft feed TCP port.
	 * @param outputDir - Directory used for both reading persisted state and writing output.
	 * @param leaderboard - The leaderboard store instance.
	 * @param competitors - The competitor store instance.
	 * @param processor - The document processor instance.
	 */
	constructor(
		host: string,
		port: number,
		outputDir: string,
		leaderboard: LeaderboardStore,
		competitors: CompetitorStore,
		processor: DocumentProcessor,
	) {
		this.host = host;
		this.port = port;
		this.outputDir = outputDir;
		this.leaderboard = leaderboard;
		this.competitors = competitors;
		this.processor = processor;
	}

	/**
	 * Loads previously persisted leaderboard and competitor data from disk.
	 * Failures are logged as warnings and do not prevent startup.
	 */
	private loadExistingState(): void {
		const leaderboardPath = path.join(this.outputDir, "Leaderboard.json");
		if (fs.existsSync(leaderboardPath)) {
			try {
				const saved = JSON.parse(
					fs.readFileSync(leaderboardPath, "utf8"),
				) as LeaderboardStoreData;
				if (saved.positions) {
					this.leaderboard.loadFromDisk(saved);
					console.log("Loaded existing Leaderboard.json from disk.");
				}
			} catch (err) {
				console.warn(`Could not load Leaderboard.json: ${(err as Error).message}`);
			}
		}

		const competitorPath = path.join(this.outputDir, "CompetitorList.json");
		if (fs.existsSync(competitorPath)) {
			try {
				const saved = JSON.parse(
					fs.readFileSync(competitorPath, "utf8"),
				) as Record<string, unknown>;
				this.competitors.setData(saved.data as Record<string, unknown>);
				console.log("Loaded existing CompetitorList.json from disk.");
			} catch (err) {
				console.warn(`Could not load CompetitorList.json: ${(err as Error).message}`);
			}
		}
	}

	/**
	 * Opens a TCP connection to the feed server and starts the async packet read loop.
	 * Schedules a reconnect 2 seconds after any connection or parse error.
	 */
	private connect(): void {
		console.log(`Connecting to ${this.host}:${this.port} ...`);

		const socket = net.createConnection({ host: this.host, port: this.port }, () => {
			console.log("Connected.");
		});

		socket.setTimeout(0);

		const reader = new BufferedReader(socket);

		const loop = async (): Promise<void> => {
			try {
				while (true) {
					const xmlText = await PacketReader.readXmlDocument(reader);
					this.processor.process(xmlText);
				}
			} catch (err) {
				console.error(`Connection/parser error: ${(err as Error).message}`);
				socket.destroy();
				console.log("Reconnecting in 2 seconds...");
				setTimeout(() => this.connect(), 2000);
			}
		};

		socket.on("connect", () => {
			loop();
		});

		socket.on("error", (err: Error) => {
			console.error(`Socket error: ${err.message}`);
		});
	}

	/**
	 * Starts the feed client:
	 * 1. Creates the output directory.
	 * 2. Loads any persisted state from disk.
	 * 3. Renders the leaderboard immediately if positions exist.
	 * 4. Opens the TCP connection to the feed.
	 */
	run(): void {
		fs.mkdirSync(this.outputDir, { recursive: true });
		this.loadExistingState();
		if (this.leaderboard.hasPositions()) {
			this.processor.renderLeaderboard();
		}
		this.connect();
	}
}
