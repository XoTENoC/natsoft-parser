import { BufferedReader } from "./BufferedReader.js";

/** Magic bytes that must appear at the start of every packet header. */
const HEADER_MAGIC = Buffer.from("!@#");

/** Total size of the fixed packet header in bytes. */
const HEADER_SIZE = 10;

/**
 * Thrown when a packet does not conform to the expected framing protocol.
 */
export class PacketError extends Error {}

/**
 * Handles framing and reassembly of Natsoft TCP packets into complete XML documents.
 *
 * The Natsoft protocol frames each XML document as one or more sequential packets.
 * Each packet has a 10-byte header:
 * - Bytes 0–2: magic `!@#`
 * - Bytes 3–7: ASCII decimal payload length (5 chars, zero-padded)
 * - Byte 8: previous packet ID (`=` if first)
 * - Byte 9: next packet ID (`=` if last)
 */
export class PacketReader {
	/**
	 * Returns the next packet ID in the sequence: A–Z → a–z → A (wraps after `z`).
	 *
	 * @param id - The current packet ID character.
	 * @returns The next packet ID character.
	 */
	static nextPacketId(id: string): string {
		if (id === "Z") return "a";
		if (id === "z") return "A";
		return String.fromCharCode(id.charCodeAt(0) + 1);
	}

	/**
	 * Reads one packet from the buffered stream.
	 *
	 * @param reader - The buffered reader wrapping the socket.
	 * @returns A tuple of `[prevId, nextId, payload]`.
	 * @throws {PacketError} If the packet header is malformed.
	 */
	static async readPacket(reader: BufferedReader): Promise<[string, string, Buffer]> {
		const header = await reader.readExact(HEADER_SIZE);

		if (!header.subarray(0, 3).equals(HEADER_MAGIC)) {
			throw new PacketError(`Invalid packet magic: ${header.subarray(0, 3).toString("hex")}`);
		}

		const lenStr = header.subarray(3, 8).toString("ascii");
		const payloadLen = parseInt(lenStr, 10);
		if (isNaN(payloadLen)) {
			throw new PacketError(`Invalid payload length: ${lenStr}`);
		}

		const prevId = String.fromCharCode(header[8]);
		const nextId = String.fromCharCode(header[9]);
		const payload = await reader.readExact(payloadLen);

		return [prevId, nextId, payload];
	}

	/**
	 * Reads and reassembles a complete XML document from one or more consecutive packets.
	 *
	 * @param reader - The buffered reader wrapping the socket.
	 * @returns The full XML document as a UTF-8 string.
	 * @throws {PacketError} If packet sequencing is broken.
	 */
	static async readXmlDocument(reader: BufferedReader): Promise<string> {
		const parts: Buffer[] = [];
		let expectedCurrentId = "A";
		let expectedPrev = "=";

		while (true) {
			const [prevId, nextId, payload] = await PacketReader.readPacket(reader);

			if (prevId !== expectedPrev) {
				throw new PacketError(
					`Packet chain broken: expected prevId '${expectedPrev}', got '${prevId}'`,
				);
			}

			parts.push(payload);
			const currentId = expectedCurrentId;

			if (nextId === "=") break;

			expectedPrev = currentId;
			expectedCurrentId = PacketReader.nextPacketId(currentId);

			if (nextId !== expectedCurrentId) {
				throw new PacketError(
					`Unexpected next packet id: expected '${expectedCurrentId}', got '${nextId}'`,
				);
			}
		}

		const xmlBytes = Buffer.concat(parts);
		try {
			return xmlBytes.toString("utf8");
		} catch {
			return xmlBytes.toString("latin1");
		}
	}
}
