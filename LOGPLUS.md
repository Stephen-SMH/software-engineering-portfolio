# Blog posts from Log+

The blog builds from two sources:

- Markdown files in `src/posts/` (always).
- Posts published in Log+, read from the Log+ Content API at build time (optional).

The site never depends on Log+ while someone is reading it. Posts are fetched while the site builds, and images are copied into the site.

| Situation | What gets built |
| --- | --- |
| `LOGPLUS_URL` and `LOGPLUS_KEY` not set | Local posts only |
| Log+ reachable | Local posts plus Log+ posts and shelves. A copy is saved to `.cache/logplus/` |
| Log+ unreachable | The last saved copy. With no copy, local posts only. The build never fails because of Log+ |

If a Log+ post has the same slug as a file in `src/posts/`, the local file wins.

## Set up

1. In Log+, open **Settings → Integrations → Connected sites → Connect a site** and fill in:
   - **Post address**: `https://stephen-smh.github.io/software-engineering-portfolio/en/blog/{slug}/`
   - **Website address**: `https://stephen-smh.github.io/software-engineering-portfolio/en/blog/`

   Copy the site key it shows. It is shown only once.
2. In this GitHub repository, open **Settings → Secrets and variables → Actions** and add:
   - the variable `LOGPLUS_URL`, set to your Log+ address, e.g. `https://write.example.com`;
   - the secret `LOGPLUS_KEY`, set to the site key.
3. To rebuild automatically when you publish:
   - Create a fine-grained GitHub token for this repository with **Contents: read and write**.
   - In the Log+ connected site, set **Webhook** to `https://api.github.com/repos/Stephen-SMH/software-engineering-portfolio/dispatches`.
   - Set **Webhook token** to that GitHub token.
   - Press **Test webhook**. It should answer `204`.

   The deploy workflow already listens for the Log+ events.

For a local build, put the same two values in `.env` (it is not committed), or pass them on the command line:

    LOGPLUS_URL=http://127.0.0.1:8000 LOGPLUS_KEY=lp_site_… npm run build

## How Log+ posts map onto this site

| Log+ | This site |
| --- | --- |
| Title, summary, publish and update dates | `title`, `description`, `date`, `updated` |
| Tags (tag slugs) | `tags`. A post with no tags gets `notes` |
| Rendered HTML and headings | The post body and its table of contents |
| Cover image | `image`, with images saved to `public/logplus-media/` |
| Drafted with the AI writer | `aiAssisted` |
| Folders marked **Publish as a shelf** | Extra shelves after the hand-picked `SHELVES` in `src/lib/blog.ts` |

The post icon and tile colour are chosen from the tags and shelf. Change them in `src/lib/logplus.ts`.

The loader is in `src/lib/logplus.ts`, and the collections are in `src/content.config.ts`. The API contract is `docs/CONTENT_API.md` in the Log+ repository.
