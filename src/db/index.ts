import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

// Supabase's transaction pooler (port 6543) needs prepare: false, and it hangs on pipelined queries:
// postgres.js 4 pipelines once all 10 connections are busy, so a page's parallel reads never came back.
// query_timeout is the backstop if the pooler goes silent again (fail in 30 s, not minutes).
// In dev, hot reload re-runs this file: reuse the client kept on globalThis instead of opening a new pool each time.
const g = globalThis as typeof globalThis & { pgClient?: postgres.Sql };
const client = g.pgClient ?? postgres(url, { prepare: false, max_pipeline: 1, query_timeout: 30 });
if (process.env.NODE_ENV !== "production") g.pgClient = client;
export const db = drizzle(client, { schema });
