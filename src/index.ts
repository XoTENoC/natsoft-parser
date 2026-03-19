import "dotenv/config";
import { LeaderboardStore } from "./store/LeaderboardStore.js";
import { CompetitorStore } from "./store/CompetitorStore.js";
import { FlowicsClient } from "./output/FlowicsClient.js";
import { DocumentProcessor } from "./xml/DocumentProcessor.js";
import { FeedClient } from "./net/FeedClient.js";

const HOST = process.env.NATSOFT_HOST ?? "natsoft.com.au";
const PORT = parseInt(process.env.NATSOFT_PORT ?? "8889", 10);
const OUTPUT_DIR = process.env.OUTPUT_DIR ?? "natsoft_json";
const FLOWICS_DEBUG = process.env.FLOWICS_DEBUG === "true";

const leaderboard = new LeaderboardStore();
const competitors = new CompetitorStore();
const flowics = new FlowicsClient({
	leaderboard: {
		bearerToken: process.env.FLOWICS_LEADERBOARD_BEARER_TOKEN ?? "",
		url: process.env.FLOWICS_LEADERBOARD_URL ?? "",
	},
	grid: {
		bearerToken: process.env.FLOWICS_GRID_BEARER_TOKEN ?? "",
		url: process.env.FLOWICS_GRID_URL ?? "",
	},
	pointsSeries: {
		bearerToken: process.env.FLOWICS_POINTS_SERIES_BEARER_TOKEN ?? "",
		url: process.env.FLOWICS_POINTS_SERIES_URL ?? "",
	},
	pointsTeam: {
		bearerToken: process.env.FLOWICS_POINTS_TEAM_BEARER_TOKEN ?? "",
		url: process.env.FLOWICS_POINTS_TEAM_URL ?? "",
	},
	competitorList: {
		bearerToken: process.env.FLOWICS_COMPETITOR_LIST_BEARER_TOKEN ?? "",
		url: process.env.FLOWICS_COMPETITOR_LIST_URL ?? "",
	},
	counters: {
		bearerToken: process.env.FLOWICS_COUNTERS_BEARER_TOKEN ?? "",
		url: process.env.FLOWICS_COUNTERS_URL ?? "",
	},
	debugMode: FLOWICS_DEBUG,
	outputDir: OUTPUT_DIR,
});
const processor = new DocumentProcessor(OUTPUT_DIR, leaderboard, competitors, flowics);
const client = new FeedClient(HOST, PORT, OUTPUT_DIR, processor);

client.run();
