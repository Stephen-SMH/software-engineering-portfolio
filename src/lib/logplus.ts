/**
 * Log+ as an optional, decoupled source of blog posts.
 *
 * At build time this reads the Log+ Content API (/content/v1) with a read-only site key and
 * adds those posts to the `blog` collection next to the Markdown files in src/posts/.
 *
 * - Not configured (no LOGPLUS_URL / LOGPLUS_KEY): only local posts are built.
 * - Log+ unreachable: the last successful copy (.cache/logplus/) is used, else local posts
 *   only. A Log+ outage never fails the build.
 * - Images are downloaded into public/logplus-media/ so pages don't load them from Log+.
 *
 * The contract is docs/CONTENT_API.md in the Log+ repository (Content API version 1).
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { Loader, LoaderContext } from "astro/loaders";
import { loadEnv } from "vite";

const API_VERSION = 1;
const SNAPSHOT_FILE = ".cache/logplus/snapshot.json";
const MEDIA_DIR = "public/logplus-media";
const MEDIA_PATH = "logplus-media/";
const REQUEST_TIMEOUT_MS = 15_000;
const PAGE_SIZE = 100;
const MEDIA_URL = /https?:\/\/[^\s"'()<>]+\/api\/media\/([a-f0-9]{32})/g;
const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
};

// ── Content API shapes (only the fields used here) ──

type Summary = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  cover: { url: string; alt: string } | null;
  tags: { slug: string; name: string }[];
  ai_assisted: boolean;
  published_at: string;
  updated_at: string;
  shelf: { id: string; slug: string; name: string } | null;
  seo: { title: string; description: string };
};
type Post = Summary & {
  html: string;
  markdown: string;
  toc: { level: number; text: string; id: string }[];
};
type Shelf = {
  slug: string;
  name: string;
  description: string;
  color: string;
  position: number;
  posts: { slug: string }[];
};
type Snapshot = {
  fetched_at: string;
  posts: Post[];
  shelves: Shelf[];
  /** Log+ media id → file name in public/logplus-media/. */
  media: Record<string, string>;
};

// ── Fetching ──

function settings() {
  const mode = process.env.NODE_ENV === "development" ? "development" : "production";
  const env = { ...loadEnv(mode, process.cwd(), "LOGPLUS_"), ...process.env };
  const url = env.LOGPLUS_URL?.trim().replace(/\/+$/, "");
  const key = env.LOGPLUS_KEY?.trim();
  return url && key ? { url, key } : null;
}

async function api<T>(base: string, key: string, path: string): Promise<T> {
  const response = await fetch(`${base}/content/v1${path}`, {
    headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { detail?: unknown };
    throw new Error(`${path} answered ${response.status}${body.detail ? `: ${body.detail}` : ""}`);
  }
  return response.json() as Promise<T>;
}

async function fetchSnapshot(base: string, key: string, logger: LoaderContext["logger"]): Promise<Snapshot> {
  const site = await api<{ api_version: number }>(base, key, "/site");
  if (site.api_version !== API_VERSION)
    logger.warn(`Log+ speaks Content API v${site.api_version}; this site expects v${API_VERSION}.`);

  const summaries: Summary[] = [];
  for (let page = 1; ; page++) {
    const { posts, meta } = await api<{ posts: Summary[]; meta: { pages: number } }>(
      base,
      key,
      `/posts?limit=${PAGE_SIZE}&page=${page}`,
    );
    summaries.push(...posts);
    if (page >= meta.pages) break;
  }
  const posts = await Promise.all(
    summaries.map((p) => api<Post>(base, key, `/posts/${encodeURIComponent(p.slug)}`)),
  );
  const { shelves } = await api<{ shelves: Shelf[] }>(base, key, "/shelves");
  return { fetched_at: new Date().toISOString(), posts, shelves, media: await downloadMedia(posts) };
}

/** Saves every image a post uses into public/logplus-media/. Failures keep the remote URL. */
async function downloadMedia(posts: Post[]) {
  const urls = new Map<string, string>();
  for (const post of posts)
    for (const text of [post.html, post.markdown, post.cover?.url ?? ""])
      for (const match of text.matchAll(MEDIA_URL)) urls.set(match[1], match[0]);
  const media: Record<string, string> = {};
  await mkdir(MEDIA_DIR, { recursive: true });
  await Promise.all(
    [...urls].map(async ([id, url]) => {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
        const extension = EXTENSIONS[response.headers.get("content-type")?.split(";")[0] ?? ""];
        if (!response.ok || !extension) return;
        const file = `${id}.${extension}`;
        await writeFile(join(MEDIA_DIR, file), Buffer.from(await response.arrayBuffer()));
        media[id] = file;
      } catch {
        // Keep the Log+ URL for this image.
      }
    }),
  );
  return media;
}

let pending: Promise<Snapshot | null> | undefined;

/** One fetch per build, shared by every collection that reads Log+. */
function snapshot(logger: LoaderContext["logger"]) {
  return (pending ??= (async () => {
    const config = settings();
    if (!config) return null;
    try {
      const fresh = await fetchSnapshot(config.url, config.key, logger);
      await mkdir(dirname(SNAPSHOT_FILE), { recursive: true });
      await writeFile(SNAPSHOT_FILE, JSON.stringify(fresh));
      logger.info(`Log+: ${fresh.posts.length} posts and ${fresh.shelves.length} shelves.`);
      return fresh;
    } catch (error) {
      const cached = (await readFile(SNAPSHOT_FILE, "utf8")
        .then(JSON.parse)
        .catch(() => null)) as Snapshot | null;
      logger.warn(
        `Log+ is unreachable (${(error as Error).message}). ` +
          (cached ? `Using the copy from ${cached.fetched_at}.` : "Building with local posts only."),
      );
      return cached;
    }
  })());
}

// ── Mapping onto this site's post fields ──

const TONES = ["pink", "violet", "indigo", "sky", "green", "amber", "red"] as const;
const SHELF_HUES: Record<string, number> = {
  pink: 326,
  violet: 262,
  blue: 205,
  green: 152,
  amber: 38,
  slate: 234,
};
const ICON_HINTS: [RegExp, string][] = [
  [/agent|ai|llm|rag|prompt/, "sparkle"],
  [/test|playwright|qa/, "check"],
  [/sql|database|postgres|sqlite|redis/, "database"],
  [/docker|devops|deploy|kubernetes|ci/, "server"],
  [/api|backend|fastapi|kotlin|architecture/, "stack"],
  [/security|auth/, "shield"],
  [/hackathon|career|award/, "trophy"],
  [/terminal|cli|neovim|shell/, "terminal"],
  [/git/, "branch"],
  [/book|reading/, "book"],
];

const hash = (text: string) => [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

function iconFor(tags: string[]) {
  for (const [pattern, icon] of ICON_HINTS) if (tags.some((t) => pattern.test(t))) return icon;
  return "file";
}

/** Replaces Log+ image URLs with the downloaded copies that exist on disk. */
function localizer(snap: Snapshot, base: string) {
  return (text: string) =>
    text.replace(MEDIA_URL, (url, id: string) => {
      const file = snap.media[id];
      return file && existsSync(join(MEDIA_DIR, file)) ? base + MEDIA_PATH + file : url;
    });
}

/**
 * Wraps the local Markdown loader: local posts load first and win on a slug clash, then
 * Log+ posts are added with the same fields, rendered HTML and table of contents.
 */
export function withLogPlus(local: Loader): Loader {
  return {
    name: "logplus-posts",
    async load(context) {
      await local.load(context);
      const snap = await snapshot(context.logger);
      if (!snap) return;
      const localize = localizer(snap, context.config.base.replace(/\/?$/, "/"));
      for (const post of snap.posts) {
        const existing = context.store.get(post.slug);
        if (existing && (existing.data as { source?: string }).source !== "logplus") {
          context.logger.warn(`Log+ post "${post.slug}" skipped: a local post uses that slug.`);
          continue;
        }
        const tags = post.tags.length ? post.tags.map((t) => t.slug) : ["notes"];
        const data = await context.parseData({
          id: post.slug,
          data: {
            title: post.title,
            description: post.summary || post.seo.description || post.title,
            date: post.published_at,
            updated: post.updated_at > post.published_at ? post.updated_at : undefined,
            tags,
            icon: iconFor(tags),
            tone: TONES[hash(post.shelf?.slug ?? tags[0]) % TONES.length],
            source: "logplus",
            image: post.cover ? { url: localize(post.cover.url), alt: post.cover.alt } : undefined,
            aiAssisted: post.ai_assisted,
          },
        });
        const html = localize(post.html);
        context.store.set({
          id: post.slug,
          data,
          body: localize(post.markdown),
          digest: context.generateDigest({ html, updated: post.updated_at }),
          rendered: {
            html,
            metadata: {
              headings: post.toc.map((h) => ({ depth: h.level, slug: h.id, text: h.text })),
            },
          },
        });
      }
    },
  };
}

/** Folders published as shelves in Log+, as reading lists for the Shelves page. */
export function logPlusShelves(): Loader {
  return {
    name: "logplus-shelves",
    async load(context) {
      context.store.clear();
      const snap = await snapshot(context.logger);
      for (const shelf of snap?.shelves ?? [])
        context.store.set({
          id: shelf.slug,
          data: await context.parseData({
            id: shelf.slug,
            data: {
              title: shelf.name,
              desc: shelf.description,
              hue: SHELF_HUES[shelf.color] ?? SHELF_HUES.pink,
              position: shelf.position,
              slugs: shelf.posts.map((p) => p.slug),
            },
          }),
        });
    },
  };
}
