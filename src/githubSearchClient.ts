import axios, { type AxiosInstance, type AxiosRequestConfig, type AxiosResponse } from "axios";
import {
  type GitHubSearchClientConfig,
  type GitHubSearchResponse,
  type SearchAllOptions,
  type SearchOptions,
  type SearchResource
} from "./types";
import { buildSearchUrl, clampPerPage, GITHUB_API_BASE_URL, MAX_PER_PAGE, MAX_RESULTS } from "./utils/url";
import { assertNotAborted, wait } from "./utils/wait";

type SafeGetOptions = Pick<SearchOptions, "signal" | "textMatch">;

export class GitHubSearchClient {
  private readonly axiosInstance: AxiosInstance;
  private readonly baseUrl: string;
  private readonly logger: Pick<Console, "info" | "warn" | "error">;

  constructor(config: GitHubSearchClientConfig) {
    if (!config?.token?.trim()) {
      throw new Error("A GitHub personal access token is required.");
    }

    this.baseUrl = config.baseUrl ?? GITHUB_API_BASE_URL;
    this.logger = config.logger ?? console;

    this.axiosInstance =
      config.axiosInstance ??
      axios.create({
        headers: {
          Authorization: `Bearer ${config.token}`,
          Accept: "application/vnd.github+json",
          "User-Agent": config.userAgent ?? "github-search-api-client"
        },
        timeout: 30_000
      });
  }

  async search<T = unknown>(
    resource: SearchResource,
    query: string,
    options: SearchOptions = {}
  ): Promise<GitHubSearchResponse<T>> {
    const url = buildSearchUrl(resource, query, {
      ...options,
      baseUrl: this.baseUrl
    });

    const response = await this.safeGet<GitHubSearchResponse<T>>(url, {
      signal: options.signal,
      textMatch: options.textMatch
    });

    return response.data;
  }

  async searchAll<T = unknown>(
    resource: SearchResource,
    query: string,
    options: SearchAllOptions = {}
  ): Promise<GitHubSearchResponse<T>> {
    const perPage = clampPerPage(options.perPage ?? MAX_PER_PAGE);
    const maxItems = Math.min(options.maxItems ?? MAX_RESULTS, MAX_RESULTS);
    const aggregated: T[] = [];
    let totalCount: number | undefined;
    let incomplete = false;
    let page = 1;

    while (aggregated.length < maxItems) {
      const pageResponse = await this.search<T>(resource, query, {
        ...options,
        perPage,
        page
      });

      if (totalCount === undefined) totalCount = pageResponse.total_count;
      incomplete = pageResponse.incomplete_results;

      aggregated.push(...pageResponse.items);

      if (pageResponse.items.length < perPage) break;
      if (aggregated.length >= maxItems) break;

      page += 1;
    }

    return {
      total_count: totalCount ?? aggregated.length,
      incomplete_results: incomplete,
      items: aggregated.slice(0, maxItems)
    };
  }

  async *iterate<T = unknown>(
    resource: SearchResource,
    query: string,
    options: SearchAllOptions = {}
  ): AsyncGenerator<T, void, unknown> {
    const perPage = clampPerPage(options.perPage ?? MAX_PER_PAGE);
    const maxItems = Math.min(options.maxItems ?? MAX_RESULTS, MAX_RESULTS);
    let emitted = 0;
    let page = 1;

    while (emitted < maxItems) {
      const pageResponse = await this.search<T>(resource, query, {
        ...options,
        perPage,
        page
      });

      if (!pageResponse.items.length) break;

      for (const item of pageResponse.items) {
        yield item;
        emitted += 1;
        if (emitted >= maxItems) break;
      }

      if (pageResponse.items.length < perPage || emitted >= maxItems) break;
      page += 1;
    }
  }

  private async safeGet<T>(
    url: string,
    options: SafeGetOptions = {},
    attempt = 0
  ): Promise<AxiosResponse<T>> {
    assertNotAborted(options.signal);

    const requestConfig: AxiosRequestConfig = {
      signal: options.signal,
      headers: options.textMatch
        ? {
            Accept: "application/vnd.github.text-match+json"
          }
        : undefined
    };

    try {
      return await this.axiosInstance.get<T>(url, requestConfig);
    } catch (error: unknown) {
      const axiosError = error as { response?: AxiosResponse };
      const response = axiosError.response;

      if (!response) throw error;
      if (![403, 429].includes(response.status)) throw error;

      const delaySeconds = this.getRetryDelaySeconds(response);
      if (!delaySeconds) throw error;

      this.logger.info?.(
        `GitHub rate limit hit (status ${response.status}). Sleeping for ${delaySeconds}s before retry #${
          attempt + 1
        }`
      );

      await wait(delaySeconds * 1000, options.signal);
      return this.safeGet<T>(url, options, attempt + 1);
    }
  }

  private getRetryDelaySeconds(response: AxiosResponse): number | null {
    const retryAfterHeader = response.headers["retry-after"];
    if (retryAfterHeader) {
      const retryAfter = Number.parseInt(String(retryAfterHeader), 10);
      if (Number.isFinite(retryAfter) && retryAfter > 0) {
        return retryAfter;
      }
    }

    const remaining = Number.parseInt(String(response.headers["x-ratelimit-remaining"] ?? ""), 10);
    const reset = Number.parseInt(String(response.headers["x-ratelimit-reset"] ?? ""), 10);

    if (remaining === 0 && Number.isFinite(reset)) {
      const now = Math.floor(Date.now() / 1000);
      const waitSeconds = Math.max(reset - now, 1);
      return waitSeconds;
    }

    return null;
  }
}

