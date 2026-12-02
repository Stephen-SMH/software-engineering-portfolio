import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";
import { logPlusShelves, withLogPlus } from "./lib/logplus";

/**
 * Blog posts: one Markdown file per post in src/posts/. The file name is the URL slug.
 * Posts are written in English and served under every locale.
 *
 * Posts published in Log+ are added too when LOGPLUS_URL and LOGPLUS_KEY are set
 * (see src/lib/logplus.ts and LOGPLUS.md). Without them, only local posts are built.
 */
const blog = defineCollection({
  loader: withLogPlus(glob({ pattern: "**/*.md", base: "./src/posts" })),
  schema: z.object({
    title: z.string(),
    /** Short title used on shelves; falls back to `title`. */
    short: z.string().optional(),
    description: z.string(),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    tags: z.array(z.string()).min(1),
    /** Icon tile on cards and rows. See ICONS in src/lib/blog.ts. */
    icon: z.string().default("sparkle"),
    /** Tile colour. See TONES in src/lib/blog.ts. */
    tone: z.enum(["pink", "violet", "indigo", "sky", "green", "amber", "red"]).default("pink"),
    /** Optional pipeline drawn on the cover panel; `coverFocus` is the highlighted step. */
    cover: z.array(z.string()).optional(),
    coverFocus: z.number().optional(),
    /** Sample copy that still needs a real write-up; shows a "Placeholder" pill. */
    placeholder: z.boolean().default(false),
    /** Drafts build in `astro dev` only. */
    draft: z.boolean().default(false),
    /** Where the post came from: a Markdown file here, or Log+. */
    source: z.enum(["local", "logplus"]).default("local"),
    /** Cover image (Log+ posts). */
    image: z.object({ url: z.string(), alt: z.string() }).optional(),
    /** First drafted with the Log+ AI writer. */
    aiAssisted: z.boolean().default(false),
  }),
});

/** Folders published as shelves in Log+. Merged with SHELVES in src/lib/blog.ts. */
const logplusShelves = defineCollection({
  loader: logPlusShelves(),
  schema: z.object({
    title: z.string(),
    desc: z.string(),
    hue: z.number(),
    position: z.number(),
    slugs: z.array(z.string()),
  }),
});

export const collections = { blog, logplusShelves };
