import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Entry ids come from the `slug` in an entry's frontmatter, or else from its path.
const root = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/root' }),
});
const blog = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.date(),
    tags: z.string(),
    category: z.enum(['publications', 'play']),
    image: z.optional(z.string()),
    navImage: z.optional(z.string()),
    hideTitle: z.optional(z.boolean()),
    /** Path to a custom SCSS file for this blog post (relative to src/) */
    customStyles: z.optional(z.string()),
    /** Maximum heading level to include in TOC (1-6, default: 2 for h1+h2) */
    maxTocLevel: z.optional(z.number().min(1).max(6)),
    /** Whether to hide the Substack newsletter embed (default: false) */
    hideSubstack: z.optional(z.boolean()),
  }),
});

const turtlenet = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/turtlenet' }),
  schema: z.object({
    title: z.string(),
    datePublished: z.date(),
    pageSlug: z.string(),
    cover: z.optional(z.string()),
    order: z.number(),
  }),
});

// 3. Export a single `collections` object to register your collection(s)
//    This key should match your collection directory name in "src/content"
export const collections = {
  root,
  blog,
  turtlenet,
};
