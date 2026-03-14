import * as net from "net";

/**
 * An item waiting in the pending read queue.
 */
interface PendingRead {
	size: number;
	resolve: (buf: Buffer) => void;
	reject: (err: Error) => void;
}

/**
 * Wraps a `net.Socket` and exposes {@link readExact} so callers can await
 * an exact number of bytes sequentially, without worrying about TCP fragmentation.
 */
export class BufferedReader {
	private buffer = Buffer.alloc(0);
	private pending: PendingRead[] = [];
	private closeError: Error | null = null;

	/**
	 * @param socket - The TCP socket to read from.
	 */
	constructor(socket: net.Socket) {
		socket.on("data", (chunk: Buffer) => {
			this.buffer = Buffer.concat([this.buffer, chunk]);
			this.flush();
		});

		socket.on("close", () => {
			this.closeError = new Error("Socket closed while receiving data");
			this.flush();
		});

		socket.on("error", (err: Error) => {
			this.closeError = err;
			this.flush();
		});
	}

	/**
	 * Satisfies as many pending read requests as the current buffer allows.
	 * Rejects pending reads if the socket has closed and the buffer is insufficient.
	 */
	private flush(): void {
		while (this.pending.length > 0) {
			const head = this.pending[0];
			if (this.buffer.length >= head.size) {
				this.pending.shift();
				const data = this.buffer.subarray(0, head.size);
				this.buffer = this.buffer.subarray(head.size);
				head.resolve(data);
			} else if (this.closeError) {
				this.pending.shift();
				head.reject(this.closeError);
			} else {
				break;
			}
		}
	}

	/**
	 * Reads exactly `size` bytes from the socket, waiting for more data if needed.
	 *
	 * @param size - Number of bytes to read.
	 * @returns A promise that resolves with a `Buffer` of exactly `size` bytes.
	 * @throws {Error} If the socket closes before the requested bytes arrive.
	 */
	readExact(size: number): Promise<Buffer> {
		return new Promise((resolve, reject) => {
			if (this.closeError && this.buffer.length < size) {
				reject(this.closeError);
				return;
			}
			this.pending.push({ size, resolve, reject });
			this.flush();
		});
	}
}
