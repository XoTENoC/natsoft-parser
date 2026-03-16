import * as net from "net";
import * as fs from "fs";
import { BufferedReader } from "./BufferedReader.js";
import { PacketReader } from "./PacketReader.js";
import { DocumentProcessor } from "../xml/DocumentProcessor.js";

/**
 * Manages the TCP connection to the Natsoft timing feed and drives the packet read loop.
 * The connection automatically reconnects after 2 seconds on any error.
 */
export class FeedClient {
	private readonly host: string;
	private readonly port: number;
	private readonly outputDir: string;
	private readonly processor: DocumentProcessor;

	/**
	 * @param host - Natsoft feed hostname.
	 * @param port - Natsoft feed TCP port.
	 * @param outputDir - Directory to write output files into.
	 * @param processor - The document processor instance.
	 */
	constructor(
		host: string,
		port: number,
		outputDir: string,
		processor: DocumentProcessor,
	) {
		this.host = host;
		this.port = port;
		this.outputDir = outputDir;
		this.processor = processor;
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
	 * Starts the feed client by creating the output directory and opening the TCP connection.
	 */
	run(): void {
		fs.mkdirSync(this.outputDir, { recursive: true });
		this.connect();
	}
}
