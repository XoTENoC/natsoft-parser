import "dotenv/config";
import { LeaderboardStore } from "./store/LeaderboardStore.js";
import { CompetitorStore } from "./store/CompetitorStore.js";
import { FlowicsClient } from "./output/FlowicsClient.js";
import { Display } from "./output/Display.js";
import { DocumentProcessor } from "./xml/DocumentProcessor.js";
import { FeedClient } from "./net/FeedClient.js";

const HOST = process.env.NATSOFT_HOST ?? "natsoft.com.au";
const PORT = parseInt(process.env.NATSOFT_PORT ?? "8889", 10);
const OUTPUT_DIR = process.env.OUTPUT_DIR ?? "natsoft_json";
const FLOWICS_BEARER_TOKEN = process.env.FLOWICS_BEARER_TOKEN ?? "";
const FLOWICS_URL = process.env.FLOWICS_URL ?? "";

const leaderboard = new LeaderboardStore();
const competitors = new CompetitorStore();
const flowics = new FlowicsClient(FLOWICS_BEARER_TOKEN, FLOWICS_URL);
const display = new Display();
const processor = new DocumentProcessor(OUTPUT_DIR, leaderboard, competitors, display, flowics);
const client = new FeedClient(HOST, PORT, OUTPUT_DIR, leaderboard, competitors, processor);

client.run();
