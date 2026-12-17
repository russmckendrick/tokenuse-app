export const SITE_URL = "https://tokenuse.app";
export const SITE_NAME = "Token Use";

export const DEFAULT_TITLE = "Token Use - AI Token Usage & Cost Tracker for Coding Tools";
export const DEFAULT_DESCRIPTION =
  "Track AI coding token usage, costs, models, projects, and quotas across Claude Code, Codex, Grok Build, GitHub Copilot, and Gemini with a local TUI and desktop app.";
export const DEFAULT_OG_IMAGE = "/media/tokenuse-og.jpg";
export const DEFAULT_OG_IMAGE_ALT =
  "Token Use — Where do your tokens go? A glowing orange and purple graph shows a sample cost of $48.32.";

export type JsonLd = Record<string, unknown> | Record<string, unknown>[];

export function absoluteSiteUrl(pathOrUrl: string): string {
  return new URL(pathOrUrl, SITE_URL).href;
}

export function safeJsonLd(value: JsonLd): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
