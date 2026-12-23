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
import { getProduct, getProductStrengths } from '@/lib/products'
import { catalogCopy, catalogUnits, getCatalogOverview, selectablePackage } from '@/lib/product-copy'
import { formatRegionPrice, getCatalogPriceVariant, getRegionalPriceAmount, getRegionalPriceStatus } from '@/lib/region-pricing'
import { getRegion, regionPath } from '@/lib/regions'
import { regionAlternates } from '@/lib/region-metadata'
import { SITE_NAME, SITE_SHORT_NAME, SITE_URL } from '@/lib/site-seo'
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
    openGraph: { title, description, siteName: SITE_SHORT_NAME, type: 'website', url: regionPath(region.id, `/product/${slug}`), locale: region.locale.replace('-', '_'), images: [product.image] },
  }
}

export default async function RegionalProductPage({ params }: Props) {
  const { region: id, slug } = await params
  const region = getRegion(id)
  const product = getProduct(slug)
  if (!region || !product) notFound()
  const isIndonesianReta = region.id === 'id' && product.slug === 'retatrutide'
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
          {isIndonesianReta && (
            <section id="kualitas" className="mx-auto max-w-4xl scroll-mt-24 px-4 py-12 sm:px-6" aria-labelledby="reta-catalog-heading">
              <h2 id="reta-catalog-heading" className="font-display text-3xl font-bold text-primary">Varian, harga, dan COA Regen Reta</h2>
              <p className="mt-3 leading-relaxed text-muted-foreground">Bandingkan varian Retatrutide untuk riset laboratorium. Harga mulai dari format termurah yang tercantum untuk tiap varian. Laporan uji (COA) berlaku untuk sampel dan lot yang tertulis di dokumen.</p>
              <dl className="mt-5 divide-y divide-border border-y border-border">
                {getProductStrengths(product).map(({ id, name, priceKey, catalogCoa }) => {
                  const variant = getCatalogPriceVariant(region.id, priceKey)
                  const startingPrice = getRegionalPriceStatus(region.id, priceKey, variant) === 'available'
                    ? formatRegionPrice(region, priceKey, variant)
                    : null
                  return (
                    <div key={id} className="grid gap-1.5 py-4 sm:grid-cols-[1fr_1fr_1.2fr] sm:gap-4">
                      <dt className="font-medium">{catalogUnits(name)}</dt>
                      <dd className="text-sm">
                        {startingPrice ? <>Mulai {startingPrice}<span className="block text-muted-foreground">{catalogCopy.id.variants[variant].label}</span></> : 'Harga dikonfirmasi oleh Regen.'}
                      </dd>
                      <dd className="text-sm">{catalogCoa ? (
                        <a href={catalogCoa.href} rel="nofollow" className="text-primary underline underline-offset-4">
                          COA lot {catalogCoa.lot}{catalogCoa.laboratory && ` · ${catalogCoa.laboratory}`}
                        </a>
                      ) : <span className="text-muted-foreground">COA belum tercantum di katalog.</span>}</dd>
                    </div>
                  )
                })}
              </dl>
              <h3 className="mt-8 text-xl font-semibold text-foreground">Cara cek Reta asli dari label dan laporan uji</h3>
              <ol className="mt-4 list-decimal space-y-3 pl-5 leading-relaxed">
                <li>Cari tulisan “Lot” atau “Batch” pada label kemasan, lalu catat kodenya persis seperti yang tercetak.</li>
                <li>Pilih varian di katalog dan buka laporan ujinya. Cocokkan nama sampel, jumlah yang tertera pada label, dan nomor lot. Bedakan jumlah pada label dari jumlah yang diukur oleh laboratorium.</li>
                <li>Jika kode berbeda atau laporan belum tercantum, minta dokumen untuk lot pada kemasan. Hasil pada COA berlaku untuk sampel yang diuji. Nomor lot yang cocok saja belum membuktikan keaslian setiap kemasan.</li>
              </ol>
            </section>
          )}
          <Formats />
          {!isIndonesianReta && (
            <>
              <LabTesting />
              <Reviews />
            </>
          )}
          <RecommendedProducts currentSlug={product.slug} />
          <Faq />
        </CatalogAccess>
      </main>
      <SiteFooter />
    </div>
  )
}
