import type { Pool, PoolClient } from "pg";
export const pool: Pool;
export function transaction<T>(fn: (db: PoolClient) => Promise<T>): Promise<T>;
