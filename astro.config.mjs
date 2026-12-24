import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import yaml from '@rollup/plugin-yaml';
import remarkRecipeVariants from './src/lib/remark-recipe-variants.mjs';

export default defineConfig({
  site: 'https://devines.org',
  output: 'static',
  integrations: [mdx()],
  vite: {
    plugins: [
      yaml(),
      {
        name: 'geojson',
        transform(code, id) {
          if (id.endsWith('.geojson')) {
            return { code: `export default ${code}` };
          }
        },
      },
    ],
  },
  markdown: {
    remarkPlugins: [remarkRecipeVariants],
    shikiConfig: { theme: 'github-dark' },
  },
});
