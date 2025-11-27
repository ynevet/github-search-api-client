import type { AxiosInstance } from "axios";

export type SearchResource =
  | "code"
  | "commits"
  | "issues"
  | "repositories"
  | "topics"
  | "users";

export interface GitHubSearchResponse<T = unknown> {
  total_count: number;
  incomplete_results: boolean;
  items: T[];
  documentation_url?: string;
  message?: string;
}

export interface SearchOptions {
  perPage?: number;
  page?: number;
  sort?: string;
  order?: "asc" | "desc";
  textMatch?: boolean;
  signal?: AbortSignal;
}

export interface SearchAllOptions extends Omit<SearchOptions, "page"> {
  maxItems?: number;
}

export interface BatchQuery {
  resource: SearchResource;
  query: string;
  maxItems?: number;
  perPage?: number;
  sort?: string;
  order?: "asc" | "desc";
}

export interface GitHubSearchClientConfig {
  token: string;
  baseUrl?: string;
  userAgent?: string;
  logger?: Pick<Console, "info" | "warn" | "error">;
  axiosInstance?: AxiosInstance;
}

