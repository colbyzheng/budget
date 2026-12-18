import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

// Supabase's transaction pooler (port 6543) needs prepare: false, and it hangs on pipelined queries:
// postgres.js 4 pipelines once all 10 connections are busy, so a page's parallel reads never came back.
// query_timeout is the backstop if the pooler goes silent again (fail in 30 s, not minutes).
const client = postgres(url, { prepare: false, max_pipeline: 1, query_timeout: 30 });
export const db = drizzle(client, { schema });
