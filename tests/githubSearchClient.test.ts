import nock from "nock";
import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from "vitest";
import { GitHubSearchClient } from "../src";
import { buildSearchUrl } from "../src";

const token = "test-token";

describe("GitHubSearchClient", () => {
  beforeAll(() => {
    nock.disableNetConnect();
  });

  afterAll(() => {
    nock.enableNetConnect();
  });

  afterEach(() => {
    nock.cleanAll();
    vi.useRealTimers();
  });

  it("builds GitHub search URLs with sane defaults", () => {
    const url = buildSearchUrl("repositories", "language:typescript stars:>5000", {
      sort: "stars",
      order: "desc",
      perPage: 200,
      page: 3
    });

    expect(url).toContain("/search/repositories");
    expect(url).toContain("per_page=100"); // clamped
    expect(url).toContain("page=3");
    expect(url).toContain("sort=stars");
    expect(url).toContain("order=desc");
  });

  it("performs single page searches", async () => {
    const client = new GitHubSearchClient({ token });

    nock("https://api.github.com")
      .get(/\/search\/repositories/)
      .query(true)
      .reply(200, createResponse(1));

    const result = await client.search("repositories", "test");

    expect(result.items).toHaveLength(1);
    expect(result.total_count).toBe(1);
  });

  it("aggregates multiple pages respecting max items", async () => {
    const client = new GitHubSearchClient({ token });

    nock("https://api.github.com")
      .get(/\/search\/code/)
      .query(q => q.page === "1")
      .reply(200, createResponse(100))
      .get(/\/search\/code/)
      .query(q => q.page === "2")
      .reply(200, createResponse(100))
      .get(/\/search\/code/)
      .query(q => q.page === "3")
      .reply(200, createResponse(100));

    const result = await client.searchAll("code", "repo:nodejs/node", { maxItems: 180 });

    expect(result.items).toHaveLength(180);
  });

  it("retries when hitting rate limits with Retry-After header", async () => {
    const client = new GitHubSearchClient({ token });
    vi.useFakeTimers();

    const scope = nock("https://api.github.com")
      .get(/\/search\/issues/)
      .query(true)
      .reply(403, {}, { "Retry-After": "2" })
      .get(/\/search\/issues/)
      .query(true)
      .reply(200, createResponse(2));

    const promise = client.search("issues", "repo:vercel/next.js is:open");

    await vi.advanceTimersByTimeAsync(2000);
    const result = await promise;

    expect(result.items).toHaveLength(2);
    expect(scope.isDone()).toBe(true);
  });
});

function createResponse(items: number) {
  return {
    total_count: 250,
    incomplete_results: false,
    items: Array.from({ length: items }, (_, index) => ({ id: index + 1 }))
  };
}

