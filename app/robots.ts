import type { MetadataRoute } from 'next'
import { getSeoSiteUrl } from '@/lib/site-config'

// Public pages can be indexed. The CRM and internal endpoints stay out of search engines.
export default function robots(): MetadataRoute.Robots {
  const base = getSeoSiteUrl()
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/crm', '/connect', '/api', '/auth'] },
    sitemap: `${base}/sitemap.xml`,
    host: base,
  }
}
