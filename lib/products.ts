// Shared product catalog data used by the homepage catalog, product cards,
// and the dedicated product pages.

import type { RegionId } from './regions'

export type VariantId = 'basic' | 'cartridge' | 'pen' | 'nasal'

export interface ProductVariant {
  id: VariantId
  label: string
  note: string
}

// Display copy is localized in product-copy.ts; market prices belong in
// region-pricing.ts.
export const VARIANTS: (ProductVariant & { id: Exclude<VariantId, 'nasal'> })[] = [
  {
    id: 'basic',
    label: 'Basic Package',
    note: 'Basic package for laboratory research. Confirm package contents with our team.',
  },
  {
    id: 'cartridge',
    label: 'Cartridge Package',
    note: 'Refill cartridge for the Regen Pen device.',
  },
  {
    id: 'pen',
    label: 'Pen Package',
    note: 'Pre-filled pen package for laboratory research.',
  },
]

// Shared package types across regions. Product-specific prices and availability
// are resolved in region-pricing.ts.
export function getProductVariants(regionId: RegionId): typeof VARIANTS
export function getProductVariants(regionId: RegionId, priceKey: string): ProductVariant[]
export function getProductVariants(_regionId: RegionId, priceKey?: string): ProductVariant[] {
  if (priceKey === 'retatrutide-cagrilintide') {
    return VARIANTS.filter((variant) => variant.id !== 'basic')
  }
  if (priceKey === 'nad-plus-1000mg') {
    return [...VARIANTS, { id: 'nasal', label: 'Nasal Spray', note: 'NAD+ 1000mg Nasal Spray.' }]
  }
  return VARIANTS
}

export interface Product {
  slug: string
  name: string
  /** Labeled content when the product name does not already include it. */
  labelContent?: string
  catalogCoa?: CatalogCoa
  category: string
  image: string
  /** Short supporting line shown on cards. */
  tagline: string
  /** Fuller description shown on the product page. */
  description: string
  /** Dosing reference printed on the pre-filled cartridge label. */
  dosage: string
}

interface CatalogCoa {
  laboratory?: string
  lot: string
  href: string
}

export interface ProductStrength {
  id: string
  mg: number
  label?: string
  combination?: boolean
  name: string
  /** Internal pricing key; the public product URL stays unchanged. */
  priceKey: string
  /** Optional photo for this exact strength. Otherwise use the catalog illustration. */
  image?: string
  /** Lot printed on the report for this sample, independent of current inventory. */
  catalogCoa?: CatalogCoa
}

const PRODUCT_STRENGTHS: Readonly<Record<string, readonly ProductStrength[]>> = {
  'bpc-157': [
    { id: '10mg', mg: 10, label: 'BPC-157 10 mg', name: 'BPC-157 10mg', priceKey: 'bpc-157', catalogCoa: { lot: 'LREGENBP03', href: '/coa/bpc-157' } },
    { id: 'tb-500', mg: 10, label: 'BPC-157 + TB-500 10 mg', name: 'BPC-157 + TB-500 10mg', priceKey: 'bpc-157-tb-500', combination: true, catalogCoa: { lot: 'LREGENBT05', href: '/coa/bpc-157-tb-500' } },
  ],
  'mots-c': [
    { id: '10mg', mg: 10, name: 'MOTS-C 10mg', priceKey: 'mots-c' },
    { id: '30mg', mg: 30, name: 'MOTS-C 30mg', priceKey: 'mots-c-30mg' },
    { id: '40mg', mg: 40, name: 'MOTS-C 40mg', priceKey: 'mots-c-40mg' },
  ],
  retatrutide: [
    { id: '10mg', mg: 10, name: 'Retatrutide 10mg', priceKey: 'retatrutide', catalogCoa: { lot: '01.17', laboratory: 'Vanguard Laboratory', href: '/coa/retatrutide-10mg' } },
    { id: '20mg', mg: 20, name: 'Retatrutide 20mg', priceKey: 'retatrutide-20mg' },
    { id: '60mg', mg: 60, name: 'Retatrutide 60mg', priceKey: 'retatrutide-60mg', catalogCoa: { lot: 'LREGENRT03', laboratory: 'Janoshik', href: '/coa/retatrutide-60mg' } },
    { id: 'cagri', mg: 10, label: 'Reta + Cagri 10 mg + 1.5 mg', name: 'Retatrutide + Cagrilintide 10mg + 1.5mg', priceKey: 'retatrutide-cagrilintide', combination: true, image: '/products/cartridge-package.jpeg' },
  ],
  tesamorelin: [
    { id: '10mg', mg: 10, name: 'Tesamorelin 10mg', priceKey: 'tesamorelin' },
    { id: '20mg', mg: 20, name: 'Tesamorelin 20mg', priceKey: 'tesamorelin-20mg', catalogCoa: { lot: 'LREGENTE03', href: '/coa/tesamorelin' } },
  ],
  'ghk-cu': [
    { id: '50mg', mg: 50, name: 'GHK-Cu 50mg', priceKey: 'ghk-cu-50mg' },
    { id: '100mg', mg: 100, name: 'GHK-Cu 100mg', priceKey: 'ghk-cu', catalogCoa: { lot: 'LREGENGC05', href: '/coa/ghk-cu' } },
  ],
  'nad-plus': [
    { id: '500mg', mg: 500, name: 'NAD+ 500mg', priceKey: 'nad-plus', catalogCoa: { lot: 'LREGENNA08', href: '/coa/nad-plus' } },
    { id: '1000mg', mg: 1000, name: 'NAD+ 1000mg', priceKey: 'nad-plus-1000mg', catalogCoa: { lot: 'LREGENNA08', href: '/coa/nad-plus' } },
  ],
}

export function getProductStrengths(product: Product): readonly ProductStrength[] {
  return Object.hasOwn(PRODUCT_STRENGTHS, product.slug) ? PRODUCT_STRENGTHS[product.slug] : []
}

export function getDefaultProductStrength(product: Product): ProductStrength | undefined {
  return getProductStrengths(product).find((strength) => strength.priceKey === product.slug)
}
export function catalogFamilyName(product: Product): string {
  return product.name.replace(/\s+\d+(?:[.,]\d+)?\s*(?:mg|IU)\b/gi, '').trim()
}

export const products: Product[] = [
  {
    slug: 'retatrutide',
    name: 'Retatrutide 10mg',
    category: 'FAT LOSS & MUSCLE GAIN',
    image: '/products/retatrutide.jpeg',
    tagline: 'Triple-receptor agonist studied for body composition.',
    description:
      'Retatrutide is a triple-receptor (GLP-1 / GIP / glucagon) agonist studied in research settings for its effects on energy balance, appetite signalling, and body composition. Supplied as a 10mg research cartridge.',
    dosage: '200 clicks (20 clicks = 1 mg)',
  },
  {
    slug: 'cjc-1295-ipamorelin',
    name: 'CJC-1295 (No DAC) 5mg + Ipamorelin 5mg',
    category: 'MUSCLE GAIN & GROWTH',
    image: '/products/cjc1295-ipamorelin.jpeg',
    tagline: 'GHRH + ghrelin analog blend for growth hormone research.',
    description:
      'A synergistic blend of CJC-1295 (No DAC), a GHRH analog, and Ipamorelin, a selective growth hormone secretagogue. Studied together for pulsatile growth hormone release, recovery, and lean tissue support.',
    dosage: '200 clicks (20 clicks = 1 mg)',
  },
  {
    slug: 'klow80',
    name: 'KLOW80',
    labelContent: '80 mg',
    catalogCoa: { lot: 'LREGENKL04', href: '/coa/klow80' },
    category: 'RECOVERY & HEALING BLEND',
    image: '/products/klow80.jpeg',
    tagline: 'Multi-peptide blend studied for repair and recovery.',
    description:
      'KLOW80 is a multi-peptide recovery blend combining regenerative and reparative compounds. Researched for tissue repair, skin quality, and overall recovery support in a single convenient format.',
    dosage: '200 clicks',
  },
  {
    slug: 'mots-c',
    name: 'MOTS-C 10mg',
    category: 'METABOLIC & LIFESPAN',
    image: '/products/mots-c.jpeg',
    tagline: 'Mitochondrial-derived peptide for metabolic research.',
    description:
      'MOTS-C is a mitochondrial-derived peptide studied for its role in metabolic regulation, insulin sensitivity, and cellular energy. A compound of growing interest in metabolic and longevity research.',
    dosage: '200 clicks (100 clicks = 5 mg)',
  },
  {
    slug: 'nad-plus',
    name: 'NAD+ 500mg',
    category: 'REGENERATION & LIFESPAN',
    image: '/products/nad-plus.jpeg',
    tagline: 'Coenzyme central to cellular energy and repair.',
    description:
      'NAD+ (nicotinamide adenine dinucleotide) is a coenzyme central to cellular energy production and DNA repair. Widely studied in regeneration and lifespan research at a high 500mg concentration.',
    dosage: '200 clicks (20 clicks = 50 mg)',
  },
  {
    slug: 'tesamorelin',
    name: 'Tesamorelin 10mg',
    category: 'FAT LOSS & GROWTH',
    image: '/products/tesamorelin.jpeg',
    tagline: 'GHRH analog studied for visceral fat and GH support.',
    description:
      'Tesamorelin is a stabilized GHRH analog studied for its effects on visceral fat reduction and growth hormone stimulation. Supplied as a 10mg research cartridge.',
    dosage: '200 clicks (40 clicks = 2 mg)',
  },
  {
    slug: 'bpc-157',
    name: 'BPC-157 10mg',
    category: 'RECOVERY & REPAIR',
    image: '/products/bpc-157.jpeg',
    tagline: 'Body protection compound studied for tissue repair.',
    description:
      'BPC-157 is a stable gastric pentadecapeptide studied extensively for tissue repair, tendon and ligament recovery, and gut health in preclinical research.',
    dosage: '200 clicks (10 clicks = 0.5 mg)',
  },
  {
    slug: 'ghk-cu',
    name: 'GHK-Cu 100mg',
    category: 'SKIN & REGENERATION',
    image: '/products/ghk-cu.jpeg',
    tagline: 'Copper peptide studied for skin and regeneration.',
    description:
      'GHK-Cu is a naturally occurring copper tripeptide studied for skin regeneration, collagen synthesis, and wound healing. Supplied at a high 100mg concentration for research use.',
    dosage: '200 clicks (40 clicks = 2 mg)',
  },
  {
    slug: "semax",
    name: "Semax 10mg",
    catalogCoa: { lot: 'LREGENSX03', href: '/coa/semax' },
    category: 'LABORATORY RESEARCH',
    image: '/products/Semax-v.png',
    tagline: "Semax 10mg — explore package options and regional pricing.",
    description: "Semax 10mg in the Regen research catalog. Select a package to view its price in your region. Contact our team to confirm product specifications, package contents and availability.",
    dosage: '',
  },
  {
    slug: "selank",
    name: "Selank 10mg",
    category: 'LABORATORY RESEARCH',
    image: '/products/Selank-v.png',
    tagline: "Selank 10mg — explore package options and regional pricing.",
    description: "Selank 10mg in the Regen research catalog. Select a package to view its price in your region. Contact our team to confirm product specifications, package contents and availability.",
    dosage: '',
  },
  {
    slug: "hgh-191-aa-36iu",
    name: "HGH 191 AA 36IU",
    category: 'LABORATORY RESEARCH',
    image: '/products/HGH-v.png',
    tagline: "HGH 191 AA 36IU — explore package options and regional pricing.",
    description: "HGH 191 AA 36IU in the Regen research catalog. Select a package to view its price in your region. Contact our team to confirm product specifications, package contents and availability.",
    dosage: '',
  },
  {
    slug: "glutathione",
    name: "Glutathione 1500mg",
    category: 'LABORATORY RESEARCH',
    image: '/products/Glutathione-v.png',
    tagline: "Glutathione 1500mg — explore package options and regional pricing.",
    description: "Glutathione 1500mg in the Regen research catalog. Select a package to view its price in your region. Contact our team to confirm product specifications, package contents and availability.",
    dosage: '',
  },
  {
    slug: "tirzepatide",
    name: "Tirzepatide 10mg",
    catalogCoa: { lot: 'LREGENRT03', href: '/coa/tirzepatide' },
    category: 'LABORATORY RESEARCH',
    image: '/products/Tirzepatide-v.png',
    tagline: "Tirzepatide 10mg — explore package options and regional pricing.",
    description: "Tirzepatide 10mg in the Regen research catalog. Select a package to view its price in your region. Contact our team to confirm product specifications, package contents and availability.",
    dosage: '',
  },
  {
    slug: "semaglutide",
    name: "Semaglutide 5mg",
    catalogCoa: { lot: 'LREGENSG06', href: '/coa/semaglutide' },
    category: 'LABORATORY RESEARCH',
    image: '/products/Semaglutide-v.png',
    tagline: "Semaglutide 5mg — explore package options and regional pricing.",
    description: "Semaglutide 5mg in the Regen research catalog. Select a package to view its price in your region. Contact our team to confirm product specifications, package contents and availability.",
    dosage: '',
  },
  {
    slug: "cagrilintide",
    name: "Cagrilintide 3mg",
    category: 'LABORATORY RESEARCH',
    image: '/products/Cagrilintide-v.png',
    tagline: "Cagrilintide 3mg — explore Cartridge and Pen packages.",
    description: "Cagrilintide 3mg in the Regen research catalog, available in Cartridge and Pen packages. Select a package to view its price in your region.",
    dosage: '',
  },
  {
    slug: "5-amino-1mq",
    name: "5-Amino-1MQ 5mg",
    category: 'LABORATORY RESEARCH',
    image: '/products/5-amino-v.png',
    tagline: "5-Amino-1MQ 5mg — explore package options and regional pricing.",
    description: "5-Amino-1MQ 5mg in the Regen research catalog. Select a package to view its price in your region. Contact our team to confirm product specifications, package contents and availability.",
    dosage: '',
  },
]

export const catalogProducts = [...products].sort((a, b) =>
  a.name.localeCompare(b.name, 'en', { numeric: true, sensitivity: 'base' }),
)

export function getProduct(slug: string): Product | undefined {
  return products.find((p) => p.slug === slug)
}

export function getRelatedProducts(slug: string, limit = 4): Product[] {
  return products.filter((p) => p.slug !== slug).slice(0, limit)
}
