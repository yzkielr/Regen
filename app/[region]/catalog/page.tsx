import type { Metadata } from 'next'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import { CatalogAccess } from '@/components/catalog-access'
import { CatalogBrowser } from '@/components/catalog-browser'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { regionAlternates } from '@/lib/region-metadata'
import { getRegion, regionPath } from '@/lib/regions'
import { SITE_NAME, SITE_SHORT_NAME } from '@/lib/site-seo'

type Props = { params: Promise<{ region: string }> }

const copy = {
  id: {
    heading: 'Katalog',
    title: 'Jual Peptide',
    description: 'Jelajahi katalog resmi peptide riset Regen di Indonesia. Cek ukuran, harga dalam rupiah, dan panduan verifikasi keaslian pada detail produk.',
  },
  ms: { heading: 'Katalog', title: 'Katalog Produk Regen', description: 'Cari produk penyelidikan Regen mengikut nama atau kategori. Bandingkan saiz, pilihan pakej dan harga dalam ringgit.' },
  en: { heading: 'Catalog', title: 'Regen Product Catalog', description: 'Browse Regen research products by name or category. Compare sizes, packaging options and prices in your local currency.' },
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const region = getRegion((await params).region)
  if (!region) notFound()
  const text = copy[region.language]
  const title = `${text.title} | ${region.id === 'id' ? SITE_NAME : region.nativeName}`
  return {
    title, description: text.description,
    alternates: regionAlternates(region, '/catalog'),
    openGraph: {
      title, description: text.description, siteName: SITE_SHORT_NAME, type: 'website',
      url: regionPath(region.id, '/catalog'), locale: region.locale.replace('-', '_'),
    },
  }
}

export default async function CatalogPage({ params }: Props) {
  const region = getRegion((await params).region)
  if (!region) notFound()
  return (
    <>
      <SiteHeader forceSolid />
      <main>
        <div className="relative isolate overflow-hidden bg-primary pt-16">
          <div className="absolute top-12 bottom-0 left-[39%] -z-10 w-[72%] [mask-image:linear-gradient(to_right,transparent,black_24%,black_85%,transparent)] sm:left-[40%] sm:w-[60%] sm:max-w-[43rem] xl:left-1/2 xl:-translate-x-28">
            <Image src="/hero-image.jpg" alt="" fill priority sizes="(min-width: 640px) 60vw, 72vw"
              className="object-cover object-center" />
          </div>
          <div className="mx-auto flex h-[clamp(11rem,26vw,22rem)] max-w-6xl items-center px-4 pb-9 sm:px-6">
            <h1 className="font-display text-[clamp(2.5rem,12vw,9rem)] leading-none font-bold tracking-[-0.055em] text-white">
              {copy[region.language].heading}
            </h1>
          </div>
        </div>
        <CatalogAccess region={region}>
          <CatalogBrowser />
        </CatalogAccess>
      </main>
      <SiteFooter />
    </>
  )
}
