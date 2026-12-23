import type { MetadataRoute } from 'next'
import { products } from '@/lib/products'
import { REGIONS, regionPath } from '@/lib/regions'
import { regionAlternates } from '@/lib/region-metadata'
import { SITE_URL } from '@/lib/site-seo'
import { EDITOR_PATH } from '@/lib/editorial-profile'

// Date of the catalog-wide title, page content and access update.
const catalogUpdatedOn = '2026-12-08'
const indonesiaCatalogUpdatedAt = '2026-12-10'
const indonesiaProductUpdatedAt: Readonly<Record<string, string | undefined>> = {
  cagrilintide: '2026-12-18',
  'bpc-157': '2026-12-21',
  'ghk-cu': '2026-12-22',
  'hgh-191-aa-36iu': '2026-12-22',
  'mots-c': '2026-12-22',
  glutathione: '2026-12-21',
  klow80: '2026-12-23',
  'cjc-1295-ipamorelin': '2026-12-23',
  retatrutide: '2026-12-23',
}

export default function sitemap(): MetadataRoute.Sitemap {
  const absolute = (path: string) => new URL(path, SITE_URL).href
  const languages = (path = '') => Object.fromEntries(
    Object.entries(regionAlternates(REGIONS[0], path)!.languages!).map(([language, url]) => [language, absolute(String(url))]),
  )

  // Public catalog and brand profile pages belong here. COAs, QR verification, admin pages
  // and the draft privacy policy must stay out of search discovery.
  return [
    { url: absolute('/'), lastModified: '2026-12-10', alternates: { languages: languages() } },
    { url: absolute(EDITOR_PATH), alternates: { languages: { 'id-ID': absolute(EDITOR_PATH) } } },
    ...REGIONS.flatMap((region) => [
      { url: absolute(regionPath(region.id)), alternates: { languages: languages() } },
      { url: absolute(regionPath(region.id, '/about')), alternates: { languages: languages('/about') } },
      {
        url: absolute(regionPath(region.id, '/catalog')),
        lastModified: region.id === 'id' ? '2026-12-22' : undefined,
        alternates: { languages: languages('/catalog') },
      },
      ...products.map((product) => {
        const path = `/product/${product.slug}`
        const lastModified = region.id === 'id'
          ? indonesiaProductUpdatedAt[product.slug] ?? indonesiaCatalogUpdatedAt
          : catalogUpdatedOn
        return { url: absolute(regionPath(region.id, path)), lastModified, alternates: { languages: languages(path) } }
      }),
    ]),
  ]
}
