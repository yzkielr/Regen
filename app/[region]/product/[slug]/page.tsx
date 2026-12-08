import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { ProductDetail } from '@/components/product-detail'
import { CatalogAccess } from '@/components/catalog-access'
import { Formats } from '@/components/formats'
import { LabTesting } from '@/components/lab-testing'
import { Reviews } from '@/components/reviews'
import { RecommendedProducts } from '@/components/recommended-products'
import { Faq } from '@/components/faq'
import { getProduct } from '@/lib/products'
import { catalogCopy, catalogUnits, getCatalogOverview, selectablePackage } from '@/lib/product-copy'
import { getRegionalPriceAmount, getRegionalPriceStatus } from '@/lib/region-pricing'
import { getRegion, regionPath } from '@/lib/regions'
import { regionAlternates } from '@/lib/region-metadata'
import { SITE_NAME, SITE_URL } from '@/lib/site-seo'
import { articlePath } from '@/lib/articles'
import { publishedCatalogReadings } from '@/lib/article-store'

type Props = { params: Promise<{ region: string; slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { region: id, slug } = await params
  const region = getRegion(id)
  const product = getProduct(slug)
  if (!region || !product) return { title: 'Product not found — Regen' }
  const { title, description } = getCatalogOverview(product, region)
  return {
    title, description,
    alternates: regionAlternates(region, `/product/${slug}`),
    openGraph: { title, description, siteName: SITE_NAME, type: 'website', url: regionPath(region.id, `/product/${slug}`), locale: region.locale.replace('-', '_'), images: [product.image] },
  }
}

export default async function RegionalProductPage({ params }: Props) {
  const { region: id, slug } = await params
  const region = getRegion(id)
  const product = getProduct(slug)
  if (!region || !product) notFound()
  const url = SITE_URL + regionPath(region.id, `/product/${slug}`)
  const overview = getCatalogOverview(product, region)
  const format = selectablePackage(region, slug)
  const price = getRegionalPriceAmount(region.id, slug, format)
  const offer = getRegionalPriceStatus(region.id, slug, format) === 'available' && price !== null ? {
    '@type': 'Offer', url, price, priceCurrency: region.currency,
    name: `${catalogUnits(product.name)} · ${catalogCopy[region.language].variants[format].label}`,
  } : undefined
  const pageData = {
    '@context': 'https://schema.org', '@type': 'ItemPage', '@id': url + '#webpage',
    url, name: overview.title, inLanguage: region.locale, isPartOf: { '@id': SITE_URL + '/#website' },
    mainEntity: {
      '@type': 'Product', '@id': url + '#product', url, name: overview.name, description: overview.description,
      image: new URL(product.image, SITE_URL).href, brand: { '@type': 'Brand', name: SITE_NAME },
      offers: offer,
    },
  }
  const readings = await publishedCatalogReadings(region.language, { product })
  return (
    <div className="flex min-h-dvh flex-col">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(pageData).replace(/</g, '\\u003c') }} />
      <SiteHeader forceSolid />
      <main className="flex-1">
        <CatalogAccess region={region}>
          <ProductDetail
            product={product}
            readings={readings.map((reading) => ({ href: articlePath(region.language, reading.slug), title: reading.title }))}
          />
          <Formats />
          <LabTesting />
          <Reviews />
          <RecommendedProducts currentSlug={product.slug} />
          <Faq />
        </CatalogAccess>
      </main>
      <SiteFooter />
    </div>
  )
}
