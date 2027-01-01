import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { ids } from './components/starmap/catalog';

const common = {
  title: z.string().trim().min(1),
  summary: z.string().trim(),
  visibility: z.enum(['public', 'unlisted', 'private']),
  notice: z.literal('示例·待园主替换').optional(),
};

// 附页独立成集，不占八境星位，也不进入小镇和上一篇、下一篇。
const pages = defineCollection({
  loader: glob({ base: './src/content/pages', pattern: '{now,about}.md' }),
  schema: z.object({...common,updated:z.coerce.date().optional()}),
});

const source = z.object({
  url: z.url({ protocol: /^https$/ }),
  credit: z.string().trim().min(1),
  license: z.string().trim().min(1),
  licenseUrl: z.url({ protocol: /^https$/ }).optional(),
  alt: z.string().trim().min(1).optional(),
  changes: z.string().trim().min(1).optional(),
});

const stars = defineCollection({
  loader: glob({ base: './src/content', pattern: ['**/*.md', '!pages/**'] }),
  schema: ({image}) => z.object({
    ...common,
    constellation: z.enum(ids),
    type: z.enum(['article', 'gallery', 'project', 'fragment', 'playlist', 'place']),
    date: z.union([z.iso.date(), z.date()]).pipe(z.coerce.date()),
    brightness: z.number().int().min(1).max(5),
    tags: z.array(z.string().trim().min(1)),
    cover: z.union([z.literal(''), z.string().regex(/^\/(?!\/)/), image()]),
    source: source.optional(),
  }),
});
export const collections = { stars, pages };
