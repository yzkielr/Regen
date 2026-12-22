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
    heading: 'Katalog Peptide Regen Indonesia',
    title: 'Jual Peptide Indonesia: Katalog, Harga & COA',
    description: 'Bandingkan varian peptide riset, kemasan, dan harga dalam rupiah di katalog Regen Indonesia. Cek nomor lot dan COA yang tersedia pada detail produk.',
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
          <div className={region.id === 'id'
            ? 'mx-auto flex min-h-[clamp(14rem,26vw,22rem)] max-w-6xl flex-col justify-center gap-4 px-4 pt-8 pb-20 sm:px-6'
            : 'mx-auto flex h-[clamp(11rem,26vw,22rem)] max-w-6xl items-center px-4 pb-9 sm:px-6'}>
            <h1 className={region.id === 'id'
              ? 'max-w-2xl text-balance font-display text-[clamp(2.25rem,6vw,5rem)] leading-none font-bold tracking-[-0.055em] text-white'
              : 'font-display text-[clamp(2.5rem,12vw,9rem)] leading-none font-bold tracking-[-0.055em] text-white'}>
              {copy[region.language].heading}
            </h1>
            {region.id === 'id' && (
              <p className="max-w-md text-sm leading-relaxed text-white/90 sm:text-base">
                Bandingkan varian peptide riset, pilihan kemasan, dan harga dalam rupiah. Buka detail produk untuk melihat dokumen uji yang tersedia.
              </p>
            )}
          </div>
        </div>
        <CatalogAccess region={region}>
          <CatalogBrowser />
        </CatalogAccess>
        {region.id === 'id' && (
          <section aria-labelledby="catalog-guide" className="mx-auto max-w-6xl border-t border-border px-4 py-10 sm:px-6 sm:py-12">
            <h2 id="catalog-guide" className="font-display text-2xl font-bold tracking-tight text-primary">Cara membandingkan peptide di katalog Regen</h2>
            <div className="mt-5 grid gap-6 text-sm leading-relaxed text-muted-foreground sm:grid-cols-2">
              <div>
                <h3 className="mb-1 font-semibold text-foreground">Varian, kemasan, dan harga</h3>
                <p>Gunakan pencarian atau filter kategori untuk menemukan produk riset. Buka detail produk untuk membandingkan ukuran, format kemasan, dan harga yang tercantum untuk tiap pilihan.</p>
              </div>
              <div>
                <h3 className="mb-1 font-semibold text-foreground">Nomor lot dan dokumen uji</h3>
                <p>Jika laporan uji (COA) tersedia, cocokkan nama sampel dan nomor lot dengan label varian yang dipilih. Lihat <a href={regionPath(region.id, '#kualitas')} className="font-medium text-primary underline underline-offset-4">standar kualitas Regen</a> untuk memahami cara memeriksa dokumennya.</p>
              </div>
            </div>
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  )
}
