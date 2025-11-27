export { GitHubSearchClient } from "./githubSearchClient";
export type {
  BatchQuery,
  GitHubSearchClientConfig,
  GitHubSearchResponse,
  SearchAllOptions,
  SearchOptions,
  SearchResource
} from "./types";
export {
  buildSearchUrl,
  clampPerPage,
  DEFAULT_PER_PAGE,
  GITHUB_API_BASE_URL,
  MAX_PER_PAGE,
  MAX_RESULTS
} from "./utils/url";

