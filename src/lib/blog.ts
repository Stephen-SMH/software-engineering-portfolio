import { getCollection, type CollectionEntry } from "astro:content";
import { localeMeta, type Locale } from "@/content";

export type Post = CollectionEntry<"blog">;

/** Published posts, newest first. Drafts only appear in `astro dev`. */
export async function getPosts(): Promise<Post[]> {
  const all = await getCollection("blog", (p) => import.meta.env.DEV || !p.data.draft);
  return all.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export function readMinutes(post: Post) {
  const words = (post.body ?? "").replace(/```[\s\S]*?```/g, " ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

const fmt = (locale: Locale, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(`${localeMeta[locale].htmlLang}-u-ca-gregory`, { timeZone: "UTC", ...opts });

/** "Nov 22, 2026" */
export const longDate = (d: Date, locale: Locale) => fmt(locale, { month: "short", day: "2-digit", year: "numeric" }).format(d);
/** "Nov 22" */
export const shortDate = (d: Date, locale: Locale) => fmt(locale, { month: "short", day: "2-digit" }).format(d);
export const isoDate = (d: Date) => d.toISOString().slice(0, 10);

/** A post counts as new for 21 days after it is published. */
export const isNew = (post: Post, now = new Date()) => now.getTime() - post.data.date.getTime() < 21 * 864e5;

/** Hue per tone; the tile CSS (.pi-tile) derives its tint and ink from it. */
export const TONES: Record<Post["data"]["tone"], number> = {
  pink: 326,
  violet: 262,
  indigo: 234,
  sky: 205,
  green: 152,
  amber: 38,
  red: 352,
};

/** Hand-picked reading lists. Slugs that do not exist (yet) are skipped; empty shelves are hidden. */
export const SHELVES: { id: string; title: string; desc: string; hue: number; slugs: string[] }[] = [
  {
    id: "start-here",
    title: "Start here",
    desc: "If you're new here: how I work with AI, how I test, and how a feature gets from idea to production.",
    hue: 326,
    slugs: ["agents-that-draft-not-decide", "playwright-suites-that-dont-flake", "shipping-fastapi-to-render-with-docker"],
  },
  {
    id: "agentic-ai",
    title: "Agentic AI in production",
    desc: "Open protocols, structured output and the guardrails that make agents safe to ship.",
    hue: 262,
    slugs: ["agents-that-draft-not-decide"],
  },
  {
    id: "backend",
    title: "Backend that holds up",
    desc: "Typed boundaries, migrations you can undo and APIs that survive real traffic.",
    hue: 205,
    slugs: ["six-platform-apis-behind-one-registry", "shipping-fastapi-to-render-with-docker"],
  },
  {
    id: "testing",
    title: "Testing like a QA",
    desc: "End-to-end suites people trust, and the habits that keep them green.",
    hue: 152,
    slugs: ["playwright-suites-that-dont-flake"],
  },
];

/** Hand-picked SHELVES first, then folders published as shelves in Log+ (same id = skipped). */
export async function getShelves() {
  const posts = await getPosts();
  const bySlug = new Map(posts.map((p) => [p.id, p]));
  // Only ask for Log+ shelves when Log+ posts exist; Astro warns about empty collections.
  const usesLogPlus = posts.some((p) => p.data.source === "logplus");
  const fromLogPlus = (usesLogPlus ? await getCollection("logplusShelves") : [])
    .sort((a, b) => a.data.position - b.data.position)
    .filter((entry) => !SHELVES.some((s) => s.id === entry.id))
    .map((entry) => ({ id: entry.id, title: entry.data.title, desc: entry.data.desc, hue: entry.data.hue, slugs: entry.data.slugs }));
  return [...SHELVES, ...fromLogPlus]
    .map((s) => ({ ...s, posts: s.slugs.map((id) => bySlug.get(id)).filter((p): p is Post => !!p) }))
    .filter((s) => s.posts.length > 0);
}

/** Tag → number of posts, most used first. */
export function tagCounts(posts: Post[]) {
  const m = new Map<string, number>();
  for (const p of posts) for (const t of p.data.tags) m.set(t, (m.get(t) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
