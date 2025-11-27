import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GitHubSearchClient } from "../src";
import type { BatchQuery, SearchResource } from "../src";

async function loadBatchQueries(): Promise<BatchQuery[]> {
  const dirname = path.dirname(fileURLToPath(import.meta.url));
  const filePath = path.join(dirname, "queries.txt");
  const raw = await fs.readFile(filePath, "utf8");

  return raw
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const [resource, query, maxItems, perPage] = line.split("|").map(part => part.trim());

      if (!resource || !query) {
        throw new Error(`Invalid line (${index + 1}): ${line}`);
      }

      return {
        resource: resource as SearchResource,
        query,
        maxItems: maxItems ? Number(maxItems) : undefined,
        perPage: perPage ? Number(perPage) : undefined
      };
    });
}

async function main() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("Set the GITHUB_TOKEN environment variable.");

  const client = new GitHubSearchClient({ token });
  const queries = await loadBatchQueries();

  for (const { resource, query, ...options } of queries) {
    const result = await client.searchAll(resource, query, options);
    console.log(
      `\n[${resource}] ${query}\n -> fetched ${result.items.length} items (GitHub total_count=${result.total_count})`
    );
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

