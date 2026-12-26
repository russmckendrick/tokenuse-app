import fallbackData from "../data/releases.fallback.json";
import { renderReleaseBody } from "./release-markdown.mjs";

export interface Release {
  tag: string;
  version: string;
  name: string;
  bodyHtml: string;
  bodyMarkdown: string;
  publishedAt: string;
  url: string;
  prerelease: boolean;
}

interface GitHubRelease {
  tag_name: string;
  name: string | null;
  body: string | null;
  published_at: string | null;
  html_url: string;
  prerelease: boolean;
  draft: boolean;
}

const REPO = "russmckendrick/tokenuse";
const API_URL = `https://api.github.com/repos/${REPO}/releases?per_page=100`;

function stripV(tag: string): string {
  return tag.replace(/^v/i, "");
}

function normalise(raw: GitHubRelease): Release {
  const body = raw.body ?? "";

  return {
    tag: raw.tag_name,
    version: stripV(raw.tag_name),
    name: raw.name?.trim() || raw.tag_name,
    bodyMarkdown: body,
    bodyHtml: renderReleaseBody(body),
    publishedAt: raw.published_at ?? "",
    url: raw.html_url,
    prerelease: raw.prerelease,
  };
}

let cache: Promise<Release[]> | null = null;

async function fetchFromGitHub(): Promise<Release[]> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "tokenuse-site-docs",
    "X-GitHub-Api-Version": "2022-11-28",
  };

  const token = import.meta.env.GITHUB_TOKEN;
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(API_URL, { headers });
  if (!res.ok) {
    throw new Error(`GitHub releases fetch failed: ${res.status} ${res.statusText}`);
  }

  const data = (await res.json()) as GitHubRelease[];
  return data.filter((release) => !release.draft).map(normalise);
}

function loadFallback(): Release[] {
  return (fallbackData as GitHubRelease[])
    .filter((release) => !release.draft)
    .map(normalise);
}

export async function getReleases(): Promise<Release[]> {
  if (!cache) {
    cache = fetchFromGitHub()
      .then((releases) => {
        if (releases.length > 0) return releases;

        console.warn("[releases] no GitHub releases found - falling back to src/data/releases.fallback.json");
        return loadFallback();
      })
      .catch((err: Error) => {
        console.warn(`[releases] ${err.message} - falling back to src/data/releases.fallback.json`);
        return loadFallback();
      });
  }

  return cache;
}

export async function getLatestRelease(): Promise<Release | null> {
  const releases = await getReleases();
  return releases.find((release) => !release.prerelease) ?? releases[0] ?? null;
}
