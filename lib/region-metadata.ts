import type { Metadata } from 'next'
import { DEFAULT_REGION, REGIONS, regionPath, type Region } from '@/lib/regions'
import { regionalHomeTitle, SITE_SHORT_NAME } from '@/lib/site-seo'

const descriptions = {
  en: 'Explore research peptides, product information and regional support from Regen Longevity Lab, with prices in your local currency.',
  ms: 'Lihat katalog peptida penyelidikan Regen Longevity Lab, maklumat produk, harga dalam MYR dan bantuan untuk Malaysia.',
  id: 'Jelajahi katalog peptida riset Regen di Indonesia, termasuk retatrutide dan tesamorelin. Lihat pilihan kemasan, harga dalam rupiah, dan informasi tiap senyawa.',
}

export function regionAlternates(region: Region, path = ''): Metadata['alternates'] {
  return {
    canonical: regionPath(region.id, path),
    languages: {
      'x-default': path ? regionPath(DEFAULT_REGION, path) : '/',
      ...Object.fromEntries(REGIONS.map((item) => [item.id === 'eu' ? 'en' : item.locale, regionPath(item.id, path)])),
    },
  }
}

export function regionMetadata(region: Region): Metadata {
  const title = regionalHomeTitle(region)
  const description = region.id === 'eu'
    ? 'Explore the Regen research peptide catalog for the European Union. Browse compounds, compare package formats and check prices in euros.'
    : descriptions[region.language]
  return {
    title, description,
    alternates: regionAlternates(region),
    openGraph: { title, description, siteName: SITE_SHORT_NAME, type: 'website', url: regionPath(region.id), locale: region.locale.replace('-', '_') },
  }
}
