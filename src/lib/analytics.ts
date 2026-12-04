/**
 * Cloudflare Web Analytics (cookie-free, ~5 KB deferred beacon, no consent banner needed).
 * Set PUBLIC_CF_ANALYTICS_TOKEN at build time (GitHub repo variable CF_ANALYTICS_TOKEN,
 * passed in .github/workflows/deploy.yml). The site token is public by design: it is
 * embedded in every page. Only production builds load the beacon, so `npm run dev`
 * and local previews never count as visits.
 */
export const CF_ANALYTICS_TOKEN: string = import.meta.env.PROD
  ? (import.meta.env.PUBLIC_CF_ANALYTICS_TOKEN ?? '').trim()
  : '';
