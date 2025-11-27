import { GitHubSearchClient } from "../src";

async function main() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    throw new Error("Set the GITHUB_TOKEN environment variable before running the example.");
  }

  const client = new GitHubSearchClient({ token });

  const result = await client.searchAll("repositories", "language:typescript stars:>5000", {
    sort: "stars",
    order: "desc",
    maxItems: 150
  });

  console.log(`Fetched ${result.items.length} repositories (GitHub total_count=${result.total_count})`);
  console.table(
    result.items.slice(0, 5).map((repo: any) => ({
      name: repo.full_name,
      stars: repo.stargazers_count,
      url: repo.html_url
    }))
  );
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

