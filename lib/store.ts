import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { Inquiry } from "./schema";

export interface StoredInquiry {
  id: string;
  createdAt: string;
  data: Inquiry;
}

const DATA_DIR = process.env.DRIPMINT_DATA_DIR ?? path.join(process.cwd(), "data");
const FILE = path.join(DATA_DIR, "inquiries.json");

// Serialise writes in-process so concurrent requests never clobber each other.
let queue: Promise<unknown> = Promise.resolve();

async function readAll(): Promise<StoredInquiry[]> {
  try {
    const raw = await fs.readFile(FILE, "utf8");
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredInquiry[]) : [];
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }
}

export function saveInquiry(data: Inquiry): Promise<StoredInquiry> {
  const task = queue.then(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const all = await readAll();
    const record: StoredInquiry = { id: randomUUID(), createdAt: new Date().toISOString(), data };
    all.push(record);
    // Atomic replace: write to a temp file then rename over the original.
    const tmp = `${FILE}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(all, null, 2), "utf8");
    await fs.rename(tmp, FILE);
    return record;
  });
  queue = task.catch(() => undefined);
  return task;
}

export async function countByType(): Promise<Record<string, number>> {
  const all = await readAll();
  return all.reduce<Record<string, number>>((acc, r) => {
    acc[r.data.type] = (acc[r.data.type] ?? 0) + 1;
    return acc;
  }, {});
}
