// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://anas325.github.io',
  base: '/',
  trailingSlash: 'always',
  i18n: {
    locales: ['en', 'fr'],
    defaultLocale: 'en',
    routing: {
      prefixDefaultLocale: true,
      // The root redirect lives in src/pages/index.astro (static hosting).
      redirectToDefaultLocale: false,
    },
  },
  integrations: [
    mdx(),
    sitemap({
      // Skip the root redirect and the 404 page
      filter: (page) => page !== 'https://anas325.github.io/' && !page.includes('/404'),
      i18n: {
        defaultLocale: 'en',
        locales: { en: 'en', fr: 'fr' },
      },
    }),
  ],
  markdown: {
    shikiConfig: {
      // Dual themes: colors switch with [data-theme] in global.css
      themes: { light: 'github-light', dark: 'github-dark-dimmed' },
      defaultColor: false,
      wrap: false,
    },
  },
  build: {
    inlineStylesheets: 'auto',
  },
});
