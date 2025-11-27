import type { SearchOptions, SearchResource } from "../types";

export const GITHUB_API_BASE_URL = "https://api.github.com";
export const DEFAULT_PER_PAGE = 30;
export const MAX_PER_PAGE = 100;
export const MAX_RESULTS = 1000;

export interface BuildSearchUrlOptions extends SearchOptions {
  baseUrl?: string;
}

export function buildSearchUrl(
  resource: SearchResource,
  query: string,
  options: BuildSearchUrlOptions = {}
): string {
  if (!resource) {
    throw new Error("A search resource (repositories, code, issues, etc.) is required.");
  }

  if (!query?.trim()) {
    throw new Error("A GitHub search query is required.");
  }

  const perPage = clampPerPage(options.perPage);
  const params = new URLSearchParams({
    q: query,
    per_page: String(perPage)
  });

  if (options.page) params.set("page", String(options.page));
  if (options.sort) params.set("sort", options.sort);
  if (options.order) params.set("order", options.order);

  const prefix = options.baseUrl ?? GITHUB_API_BASE_URL;
  return `${prefix.replace(/\/$/, "")}/search/${resource}?${params.toString()}`;
}

export function clampPerPage(perPage = DEFAULT_PER_PAGE): number {
  return Math.max(1, Math.min(perPage, MAX_PER_PAGE));
}

