# Portfolio

Personal portfolio, projects and write-ups of Ludovico Guercio, built with [Astro](https://astro.build) on a customized copy of [Astro Cactus](https://github.com/chrismwilliams/astro-theme-cactus) (v8.3.0).

## Stack

- Astro 7 + Tailwind CSS 4 + TypeScript
- Markdown/MDX content collections
- Node 24, pnpm 10

## Commands

```bash
pnpm install
pnpm dev      # local dev server
pnpm build    # static build in dist/
pnpm preview  # preview the production build
pnpm check    # astro check + biome check
pnpm lint     # biome check --write
```

## Content

Posts and projects are bilingual: English is the default locale (`/posts`, `/projects`) and Italian lives under `/it` (`/it/posts`, `/it/projects`).

```
content/
  posts/en/<slug>.md       content/posts/it/<slug>.md
  projects/en/<slug>.md    content/projects/it/<slug>.md
```

- The slug is the file name (e.g. `hac.md` → `/posts/hac/` and `/it/posts/hac/`).
- Keep the same file name in `en/` and `it/` so the language switch links the two versions.
- Posts support `title`, `description`, `publishDate`, `updatedDate`, `tags`, `draft`, `pinned`, `coverImage`.
- Projects support `title`, `description`, `repositoryLink`, `publishDate`, `updatedDate`.
- Draft posts are hidden in production builds.

CV PDFs live in `public/cv/` and are linked from `/cv`.

## Deploy (GitHub Pages)

The site is a user site served at `https://ludvious.github.io/`.

1. The repository must be public (for GitHub Pages on a free account) and named `ludvious.github.io`.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
3. Push to `main`: `.github/workflows/deploy.yml` builds and publishes `dist/`. `ci.yml` runs checks on pushes and PRs.

## Credits

Based on [Astro Cactus](https://github.com/chrismwilliams/astro-theme-cactus) by Chris Williams (MIT, see `LICENSE`).
