import { createServer } from "node:http";
import express from "express";
import app from "./src/app";
import { attachWebSocketServer } from "./src/lib/realtime";
import { instrumentPgPool } from "./src/lib/observability";

// Vercel owns the listener lifecycle. Schema preparation is deliberately not
// run here: deployment and cold starts must not mutate a live database.
if (typeof express !== "function") throw new Error("Express runtime is unavailable");
instrumentPgPool();
const server = createServer(app);
attachWebSocketServer(server);

export default server;
