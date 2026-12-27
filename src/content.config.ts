import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { ids } from './components/starmap/catalog';

const stars = defineCollection({
  loader: glob({ base: './src/content', pattern: '**/*.md' }),
  schema: ({image}) => z.object({
    title: z.string().trim().min(1),
    constellation: z.enum(ids),
    type: z.enum(['article', 'gallery', 'project', 'fragment', 'playlist', 'place']),
    date: z.union([z.iso.date(), z.date()]).pipe(z.coerce.date()),
    brightness: z.number().int().min(1).max(5),
    tags: z.array(z.string().trim().min(1)),
    summary: z.string().trim(),
    cover: z.union([z.literal(''), z.string().regex(/^\/(?!\/)/), image()]),
    visibility: z.enum(['public', 'unlisted', 'private']),
  }),
});
export const collections = { stars };
