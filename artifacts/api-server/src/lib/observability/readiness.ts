import { pool } from "@workspace/db";
import { OBSERVABILITY } from "./config";
import { recordDbQuery } from "./metrics";
import { logger } from "../logger";

export type ReadinessCheck = {
  status: "ok" | "degraded" | "fail";
  checks: {
    database: "ok" | "fail" | "timeout";
  };
  latencyMs?: number;
};

export async function checkDatabaseReadiness(): Promise<ReadinessCheck> {
  const started = performance.now();
  try {
    const timeoutMs = OBSERVABILITY.readyzDbTimeoutMs;
    await Promise.race([
      pool.query("SELECT 1 AS ok"),
      new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error("readyz_db_timeout")), timeoutMs);
      }),
    ]);
    const latencyMs = performance.now() - started;
    recordDbQuery(latencyMs, "readyz");
    return {
      status: "ok",
      checks: { database: "ok" },
      latencyMs: Math.round(latencyMs),
    };
  } catch (err) {
    const latencyMs = performance.now() - started;
    recordDbQuery(latencyMs, "readyz");
    const isTimeout = err instanceof Error && err.message === "readyz_db_timeout";
    // Only log a short error code: connection errors can contain credentials.
    const rawCode = (err as { code?: unknown } | null)?.code;
    const code = typeof rawCode === "string" && /^[A-Z0-9_]{1,48}$/.test(rawCode)
      ? rawCode
      : "UNKNOWN";
    logger.warn({ code }, "Database readiness check failed");
    return {
      status: "fail",
      checks: { database: isTimeout ? "timeout" : "fail" },
      latencyMs: Math.round(latencyMs),
    };
  }
}
