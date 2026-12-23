'use client'

import { useState } from 'react'
import { ProductImage as Image } from '@/components/product-image'
import Link from 'next/link'
import {
  ArrowLeft,
  FlaskConical,
  FileCheck2,
  Truck,
  Headset,
  MessageCircle,
} from 'lucide-react'
import { ConsultationButton } from '@/components/consultation-button'
import { useRegion } from '@/components/region-provider'
import { catalogFamilyName, getDefaultProductStrength, getProductStrengths, getProductVariants, type Product, type VariantId } from '@/lib/products'
import { catalogCopy, catalogUnits, getCatalogOverview, getProductCopy, selectablePackage } from '@/lib/product-copy'
import { getRegionalPriceLabel, isRegionalVariantSelectable } from '@/lib/region-pricing'

const uspIcons = [FlaskConical, FileCheck2, Truck, Headset]

// Simpan foto Basic Package di public/product/basic-package.png.
// Foto paket ini dipakai bersama oleh semua halaman produk.
const BASIC_PACKAGE_IMAGE = '/products/basic-package.png'

type ProductSelection = {
  regionId: string
  productSlug: string
  strengthId: string | null
  variant: VariantId
  activeImage: number
}

export function ProductDetail({ product, readings = [] }: {
  product: Product
  readings?: { href: string; title: string }[]
}) {
  const { region, language, href } = useRegion()
  const copy = catalogCopy[language]
  const strengths = getProductStrengths(product)
  const defaultStrength = getDefaultProductStrength(product)
  const defaultVariant: VariantId = 'cartridge'
  const [selection, setSelection] = useState<ProductSelection>({
    regionId: region.id,
    productSlug: product.slug,
    strengthId: defaultStrength?.id ?? null,
    variant: defaultVariant,
    activeImage: 0,
  })
  const sameProduct = selection.productSlug === product.slug
  const strength = (sameProduct ? strengths.find((item) => item.id === selection.strengthId) : undefined) ?? defaultStrength
  const priceKey = strength?.priceKey ?? product.slug
  const variants = getProductVariants(region.id, priceKey)
  const localized = getProductCopy(product, language, strength?.id)
  const overview = getCatalogOverview(product, region)

  // Keep the chosen mg when changing region. A sold-out or unlisted package
  // switches to an available format; switching product restores its defaults.
  const variant = selectablePackage(region, priceKey, sameProduct ? selection.variant : defaultVariant)
  const active = copy.variants[variant]
  const sample = variant === 'nasal' ? undefined : strength ? strength.catalogCoa : product.catalogCoa
  const selectedName = catalogUnits(localized.name) + (product.labelContent ? ' ' + product.labelContent : '')
  const productHeading = localized.catalogAlias ? (strengths.length > 1 ? overview.heading : overview.name) : selectedName
  const verificationName = strength?.combination ? selectedName
    : overview.shortName ?? overview.searchName ?? localized.catalogAlias ?? catalogFamilyName(product)
  const sampleLabel = strength && !strength.combination ? `${strength.mg} mg` : selectedName

  // Urutan thumbnail: Cartridge Package, Pen Package, Basic Package, foto produk.
  const gallery: {
    src: string
    alt: string
    variant: VariantId | null
  }[] = [
    {
      src: '/products/cartridge-package.jpeg',
      alt: `Regen ${localized.name} — ${copy.variants.cartridge.alt}`,
      variant: 'cartridge',
    },
    {
      src: '/products/pen-package.jpeg',
      alt: `Regen ${localized.name} — ${copy.variants.pen.alt}`,
      variant: 'pen',
    },
    {
      src: BASIC_PACKAGE_IMAGE,
      alt: `Regen ${localized.name} — ${copy.variants.basic.label}`,
      variant: 'basic',
    },
    {
      src: localized.image || '/placeholder.svg',
      alt: `Regen ${localized.name} — ${copy.imageAlt}`,
      variant: null,
    },
  ]
  // Only show the package formats offered for this exact product/strength.
  for (let i = gallery.length - 1; i >= 0; i--) {
    if (gallery[i].variant && !variants.some((item) => item.id === gallery[i].variant)) gallery.splice(i, 1)
  }

  const activeImage = sameProduct && selection.variant === variant &&
    selection.strengthId === (strength?.id ?? null) && gallery[selection.activeImage]
    ? selection.activeImage
    : Math.max(0, gallery.findIndex((img) => img.variant === variant))
  const currentSelection: ProductSelection = {
    regionId: region.id,
    productSlug: product.slug,
    strengthId: strength?.id ?? null,
    variant,
    activeImage,
  }

  function selectStrength(id: string) {
    const next = strengths.find((item) => item.id === id)
    if (!next) return
    const nextVariant = selectablePackage(region, next.priceKey, variant)
    setSelection({
      ...currentSelection,
      strengthId: next.id,
      variant: nextVariant,
      activeImage: Math.max(0, gallery.findIndex((img) => img.variant === nextVariant)),
    })
  }

  function selectVariant(id: VariantId) {
    if (!isRegionalVariantSelectable(region.id, priceKey, id)) return
    const idx = gallery.findIndex((img) => img.variant === id)
    setSelection({
      ...currentSelection,
      variant: id,
      activeImage: idx >= 0 ? idx : activeImage,
    })
  }

  function selectImage(idx: number) {
    const imageVariant = gallery[idx].variant
    if (imageVariant && !isRegionalVariantSelectable(region.id, priceKey, imageVariant)) return
    // Foto paket memilih format yang sama dan harga dalam mata uang region aktif.
    const availableVariant = variants.find((v) => v.id === imageVariant)
    setSelection({
      ...currentSelection,
      activeImage: idx,
      variant: availableVariant?.id ?? variant,
    })
  }

  const readingLinks = readings.length > 0 && (
    <nav aria-label={copy.readings} className="mt-5 text-sm leading-relaxed">
      <h2 className="font-semibold text-foreground">{copy.readings}</h2>
      <ul className="mt-1 space-y-1">
        {readings.map((reading) => (
          <li key={reading.href}>
            <Link href={reading.href} className="text-primary underline underline-offset-4 hover:text-accent">
              {reading.title}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )

  return (
    <section className="bg-background pt-28 pb-16 md:pt-32 md:pb-24">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <Link
          href={href('/catalog')}
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {copy.backToCatalog}
        </Link>

        <div className="mt-6 grid gap-10 lg:grid-cols-2 lg:gap-12">
          {/* Left: product image gallery */}
          <div className="flex flex-col gap-4">
            <div className="relative aspect-square overflow-hidden rounded-3xl border border-border bg-card">
              <Image
                key={gallery[activeImage].src}
                src={gallery[activeImage].src}
                alt={gallery[activeImage].alt}
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-contain"
                priority
              />
            </div>
            <div className="grid grid-cols-4 gap-3">
              {gallery.map((img, idx) => {
                const selected = idx === activeImage
                return (
                  <button
                    key={`${img.variant ?? 'product'}-${img.src}`}
                    type="button"
                    onClick={() => selectImage(idx)}
                    disabled={img.variant !== null && !isRegionalVariantSelectable(region.id, priceKey, img.variant)}
                    aria-label={`${copy.viewImage} ${img.alt}`}
                    aria-pressed={selected}
                    className={`relative aspect-square overflow-hidden rounded-xl border bg-card transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
                      selected
                        ? 'border-accent ring-1 ring-accent'
                        : 'border-border hover:border-accent/50'
                    }`}
                  >
                    <Image
                      src={img.src}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 25vw, 150px"
                      className="object-contain p-1"
                    />
                  </button>
                )
              })}
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {strength && !strength.label && strength.id !== defaultStrength?.id && !strength.image
                ? copy.strengthPhotoNotice
                : copy.photoNotice}
            </p>
          </div>

          {/* Right: product info */}
          <div className="flex flex-col">
            <span className="text-xs font-semibold uppercase tracking-wider text-accent">
              {localized.category}
            </span>
            <h1 className="mt-2 text-balance font-display text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl">
              {productHeading}
            </h1>
            <p className="mt-4 text-pretty leading-relaxed text-muted-foreground">
              {strength?.combination ? localized.description : overview.intro}
            </p>

            <div className="mt-5 flex flex-wrap items-baseline gap-2" aria-live="polite">
              <span className="font-display text-2xl font-bold text-primary sm:text-3xl">
                {getRegionalPriceLabel(region, priceKey, variant)}
              </span>
              <span className="text-sm text-muted-foreground">
                / {active.label.toLowerCase()}
              </span>
            </div>
            {variant !== 'basic' && variant !== 'nasal' && localized.dosage && (
              <p className="mt-1 text-xs text-muted-foreground">
                {copy.labelReference}: {localized.dosage}
              </p>
            )}

            {/* Strength selector sits directly above the package formats. */}
            {strengths.length > 1 && (
              <fieldset className="mt-6">
                <legend className="text-sm font-medium text-foreground">
                  {strengths.some((option) => option.label) ? copy.selectProductVariant : copy.selectStrength}
                </legend>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  {strengths.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => selectStrength(option.id)}
                      aria-pressed={option.id === strength?.id}
                      className={`min-h-[72px] min-w-0 rounded-2xl border px-2 py-4 text-left font-display font-bold text-primary transition-colors sm:min-h-[80px] sm:px-5 sm:py-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${option.label ? 'whitespace-normal text-base sm:text-lg' : 'whitespace-nowrap text-2xl sm:text-3xl'} ${
                        option.id === strength?.id
                          ? 'border-accent bg-accent/5 ring-1 ring-accent'
                          : 'border-border bg-card hover:border-accent/50'
                      }`}
                    >
                      {option.label ?? `${option.mg} mg`}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}

            <div aria-live="polite" className="mt-4 rounded-2xl border border-primary/15 bg-secondary/60 p-4 text-sm text-primary">
              {region.id === 'id' && (
                <>
                  <h2 className="mb-2 font-display text-lg font-semibold">Bagaimana cara mengecek apakah {verificationName} asli?</h2>
                  <p className="mb-3 leading-relaxed">
                    Minta foto label yang memperlihatkan nomor lot. Jika ada kartu keaslian, pindai kode QR pada kartu itu.
                    Untuk mengonfirmasi asal kemasan, kirim nomor lot dan foto label melalui{' '}
                    <Link href={href('/about') + '#official-regen-contact'} className="font-semibold underline underline-offset-4">kontak resmi Regen</Link>.
                  </p>
                  {product.slug === 'retatrutide' && (
                    <p className="mb-3 leading-relaxed">
                      <a href="#kualitas" className="font-semibold underline underline-offset-4">Bandingkan varian, harga, dan COA Reta</a> di bawah.
                    </p>
                  )}
                  {product.slug === 'cagrilintide' && (
                    <p className="mb-3 leading-relaxed">
                      Jika ada laporan uji Cagrilintide (COA), cocokkan nama sampel, jumlah isi yang tercantum,
                      dan nomor lot pada laporan dengan label kemasan. COA berlaku untuk sampel yang diuji. Nomor lot yang cocok saja
                      belum cukup untuk memastikan keaslian setiap kemasan.
                    </p>
                  )}
                  {product.slug === 'bpc-157' && (
                    <p className="mb-3 leading-relaxed">
                      Cocokkan laporan dengan varian yang dipilih: BPC-157 10 mg atau kombinasi BPC-157 + TB-500 10 mg.
                      Nama sampel, jumlah isi yang diuji, dan nomor lot pada COA harus dibaca bersama label kemasan.
                      COA berlaku untuk sampel yang diuji. Nomor lot yang cocok saja belum cukup untuk memastikan keaslian setiap kemasan.
                    </p>
                  )}
                  {product.slug === 'ghk-cu' && (
                    <p className="mb-3 leading-relaxed">
                      Cocokkan nama sampel, jumlah isi, dan nomor lot pada COA dengan label varian GHK-Cu yang dipilih.
                      Laporan untuk sampel 100 mg berlaku untuk sampel dan lot yang tercantum. Untuk varian 50 mg,
                      konfirmasikan ketersediaan laporan sesuai lot ke Regen.
                    </p>
                  )}
                  {product.slug === 'hgh-191-aa-36iu' && (
                    <p className="mb-3 leading-relaxed">
                      Jika tersedia, minta COA untuk lot HGH 191 AA 36 IU yang tercantum pada kemasan.
                      Cocokkan nama sampel dan nomor lot pada laporan dengan label, lalu cek apakah isi dan satuannya juga tercantum.
                      COA berlaku untuk sampel yang diuji. Nomor lot yang cocok saja belum cukup untuk memastikan keaslian setiap kemasan.
                    </p>
                  )}
                  {product.slug === 'mots-c' && (
                    <p className="mb-3 leading-relaxed">
                      Jika tersedia, minta COA untuk nomor lot pada kemasan {selectedName}. Cocokkan nama sampel, jumlah isi,
                      dan nomor lot di laporan dengan label. Gunakan laporan yang sesuai dengan varian 10 mg, 30 mg, atau 40 mg yang dipilih.
                      COA berlaku untuk sampel yang diuji. Nomor lot yang cocok saja belum cukup untuk memastikan keaslian setiap kemasan.
                    </p>
                  )}
                  {product.slug === 'cjc-1295-ipamorelin' && (
                    <p className="mb-3 leading-relaxed">
                      <strong>Mencari Ipamorelin asli?</strong>{' '}
                      Ipamorelin 5 mg pada produk ini dikombinasikan dengan CJC-1295 (No DAC) 5 mg.
                      Jika tersedia, minta COA untuk campuran tersebut sesuai nomor lot pada kemasan.
                      Cocokkan kedua nama senyawa, jumlah masing-masing, dan nomor lot pada label dengan laporan.
                      Laporan untuk salah satu senyawa saja belum memverifikasi kombinasi ini.
                    </p>
                  )}
                  {product.slug === 'klow80' && (
                    <p className="mb-3 leading-relaxed">
                      Cocokkan nama KLOW80, isi total 80 mg, dan nomor lot pada label dengan keterangan sampel di COA.
                      Laporan hanya berlaku untuk sampel dan lot yang tercantum. Jika nomor lot berbeda, minta laporan yang sesuai ke Regen.
                    </p>
                  )}
                  {product.slug === 'glutathione' && (
                    <p className="mb-3 leading-relaxed">
                      Jika tersedia, minta COA Glutathione untuk lot pada kemasan. Cocokkan nama sampel,
                      jumlah isi yang tercantum, dan nomor lot dengan label Glutathione 1500 mg.
                      COA berlaku untuk sampel yang diuji. Nomor lot yang cocok saja belum cukup untuk memastikan keaslian setiap kemasan.
                    </p>
                  )}
                </>
              )}
              {sample ? (
                <>
                  <p className="font-semibold">{copy.sampleReport} {sampleLabel} · Lot {sample.lot}</p>
                  {region.id === 'id' && sample.laboratory && <p>Laboratorium penguji: {sample.laboratory}</p>}
                  <p className="mt-1 leading-relaxed">{copy.matchLot}</p>
                  <a href={sample.href} rel="nofollow" className="mt-2 inline-flex min-h-10 items-center gap-2 rounded-sm font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-primary">
                    <FileCheck2 className="size-4" aria-hidden="true" /> {copy.openReport}
                  </a>
                </>
              ) : (
                <p>{copy.missingReport(variant === 'nasal' ? selectedName + ' · ' + active.label : selectedName)}</p>
              )}
            </div>

            {/* Variant selector */}
            <fieldset className="mt-6">
              <legend className="text-sm font-medium text-foreground">
                {copy.selectFormat}
              </legend>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
                {variants.map((v) => {
                  const selected = v.id === variant
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => selectVariant(v.id)}
                      disabled={!isRegionalVariantSelectable(region.id, priceKey, v.id)}
                      aria-pressed={selected}
                      className={`flex flex-col items-start rounded-2xl border p-4 text-left transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
                        selected
                          ? 'border-accent bg-accent/5 ring-1 ring-accent'
                          : 'border-border bg-card hover:border-accent/50'
                      }`}
                    >
                      <span className="font-display text-sm font-semibold text-foreground">
                        {copy.variants[v.id].label}
                      </span>
                      <span className="mt-1 font-display text-base font-bold text-primary sm:text-lg">
                        {getRegionalPriceLabel(region, priceKey, v.id)}
                      </span>
                      <span className="mt-1 text-xs leading-snug text-muted-foreground">
                        {copy.variants[v.id].note}
                      </span>
                    </button>
                  )
                })}
              </div>
            </fieldset>

            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              {copy.priceNotice}
            </p>

            <ConsultationButton
              size="lg"
              productName={`${localized.name} — ${active.label}`}
              className="mt-6 w-full gap-2 bg-accent text-accent-foreground hover:bg-accent/90"
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              {copy.orderConsultation}
            </ConsultationButton>

            {/* USP icons row */}
            <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-border pt-6 sm:grid-cols-4">
              {uspIcons.map((Icon, index) => (Icon !== FileCheck2 || sample) && (
                <li
                  key={copy.usps[index]}
                  className="flex flex-col items-center gap-2 text-center sm:items-start sm:text-left"
                >
                  <Icon className="size-5 text-accent" aria-hidden="true" />
                  <span className="text-xs leading-snug text-muted-foreground">
                    {copy.usps[index]}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-6 rounded-xl border border-border bg-muted/50 p-4 text-xs font-semibold leading-relaxed text-foreground">
              {copy.researchOnly}
            </p>
            {readingLinks}
          </div>
        </div>
      </div>
    </section>
  )
}
