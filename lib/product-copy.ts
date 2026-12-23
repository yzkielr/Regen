import type { Product, VariantId } from './products'
import { catalogFamilyName, getDefaultProductStrength, getProductStrengths, getProductVariants } from './products'
import { isRegionalVariantSelectable } from './region-pricing'
import type { Language, Region } from './regions'

type LocalizedProduct = Product & { catalogAlias?: string }
type LocalizedProductCopy = Pick<LocalizedProduct, 'category' | 'tagline' | 'description' | 'catalogAlias'>
type ProductTranslation = LocalizedProductCopy | ((name: string) => LocalizedProductCopy)

const indonesianSearchNames: Readonly<Record<string, string | undefined>> = {
  'bpc-157': 'BPC (BPC-157)',
  'ghk-cu': 'GHK-Cu (Copper Peptide)',
  'hgh-191-aa-36iu': 'HGH 191 AA (Human Growth Hormone)',
  glutathione: 'Gluta (Glutathione)',
  klow80: 'KLOW (KLOW80)',
}

const indonesianShortNames: Readonly<Record<string, string | undefined>> = {
  'cjc-1295-ipamorelin': 'CJC',
  'ghk-cu': 'GHK',
  'mots-c': 'MOTS',
  klow80: 'KLOW',
}

export function catalogProductLabel(product: Product, language: Language) {
  const alias = getProductCopy(product, language).catalogAlias
  const name = catalogFamilyName(product)
  return alias ? `${alias} (${name})` : name
}

export function catalogUnits(name: string) {
  return name.replace(/(\d)\s*(mg|IU)\b/gi, '$1 $2')
}

export function selectablePackage(region: Region, key: string, requested: VariantId = 'cartridge'): VariantId {
  const available = getProductVariants(region.id, key).filter((v) => isRegionalVariantSelectable(region.id, key, v.id))
  return available.find((v) => v.id === requested)?.id
    ?? available.find((v) => v.id === 'cartridge')?.id
    ?? available[0]?.id
    ?? 'cartridge'
}

export function getCatalogOverview(product: Product, region: Region) {
  const language = region.language
  const localized = getProductCopy(product, language)
  const heading = catalogProductLabel(product, language)
  const list = new Intl.ListFormat(region.locale)
  const strengths = getProductStrengths(product)
  const amounts = strengths.filter((s) => !s.combination).map((s) => `${s.mg} mg`)
  const blends = list.format(strengths.filter((s) => s.combination).map((s) => catalogUnits(s.name)))
  const sizes = list.format(amounts)
  const fullName = product.labelContent ? product.name + ' ' + product.labelContent : catalogUnits(product.name)
  const item = sizes ? heading + ' ' + sizes : fullName.replace(catalogFamilyName(product), heading)
  const searchName = region.id === 'id' ? indonesianSearchNames[product.slug] : undefined
  const shortName = region.id === 'id' ? indonesianShortNames[product.slug] : undefined
  const titleName = searchName ?? (region.id === 'id' && product.slug !== 'cagrilintide' ? localized.catalogAlias : undefined)
  const titleItem = titleName ? item.replace(heading, titleName) : item
  const titlePrefix = region.id === 'id' ? 'Jual ' : ''
  const keys = strengths.length ? strengths.map((s) => s.priceKey) : [product.slug]
  const formatNames = keys.flatMap((key) => getProductVariants(region.id, key)
    .filter((v) => isRegionalVariantSelectable(region.id, key, v.id))
    .map((v) => v.label.replace(/ Package$/, '')))
  const formats = list.format([...new Set(formatNames)])
  const hasCoa = product.catalogCoa || strengths.some((s) => s.catalogCoa)
  const intro = {
    id: `${item} untuk riset laboratorium.`,
    ms: `${item} untuk penyelidikan makmal.`,
    en: `${item} for laboratory research.`,
  }[language]
  const packages = formats && {
    id: `Katalog Indonesia mencantumkan kemasan ${formats}.`,
    ms: `Pilihan pakej di Malaysia merangkumi ${formats}.`,
    en: `Local package options include ${formats}.`,
  }[language]
  const coaNote = language === 'id'
    ? (hasCoa ? 'Cek nomor lot dan COA sampel di katalog resmi Regen.' : 'Konfirmasikan nomor lot dan dokumen sampel ke Regen.')
    : hasCoa && { ms: 'Lihat COA bagi lot yang disenaraikan.', en: 'View the COA for the listed sample lots.' }[language]
  const blendNote = blends && { id: `Ada juga varian kombinasi ${blends}.`, ms: `Katalog ini turut menyenaraikan gabungan ${blends}.`, en: `The catalog also lists the ${blends} combination.` }[language]
  const research = product.category !== 'LABORATORY RESEARCH' && localized.tagline
  return {
    heading,
    name: item,
    searchName,
    shortName,
    title: `${titlePrefix}${titleItem.replace(/^Regen /, '')} | Regen ${region.nativeName}`,
    description: region.id === 'id' && product.slug === 'retatrutide'
      ? `${intro} Bandingkan harga dan kemasan. Cek label, nomor lot, dan laporan uji (COA) yang tersedia.`
      : shortName
      ? `${intro} Cari ${shortName} asli? Cek pilihan paket, label, nomor lot, serta COA sesuai varian di Regen Indonesia.`
      : [intro, packages, coaNote].filter(Boolean).join(' '),
    intro: [intro, research, packages, blendNote].filter(Boolean).join(' '),
  }
}

function indonesianCatalogCopy(name: string, catalogAlias: string): LocalizedProductCopy {
  return {
    category: 'RISET LABORATORIUM',
    catalogAlias,
    tagline: `${name} — lihat pilihan paket dan harga di region Anda.`,
    description: `${name} (${catalogAlias}) dalam katalog riset Regen. Lihat pilihan paket dan harga dalam rupiah. Hubungi tim kami untuk memastikan spesifikasi produk, isi paket, dan ketersediaannya.`,
  }
}

const translations: Record<'ms' | 'id', Record<string, ProductTranslation>> = {
  ms: {
    "semax": {
      category: "KAJIAN MAKMAL",
      tagline: "Semax 10mg — lihat pilihan pakej dan harga di rantau anda.",
      description: "Semax 10mg dalam katalog kajian Regen. Pilih pakej untuk melihat harga di rantau anda. Hubungi pasukan kami untuk mengesahkan spesifikasi produk, kandungan pakej dan ketersediaannya.",
    },
    "selank": {
      category: "KAJIAN MAKMAL",
      tagline: "Selank 10mg — lihat pilihan pakej dan harga di rantau anda.",
      description: "Selank 10mg dalam katalog kajian Regen. Pilih pakej untuk melihat harga di rantau anda. Hubungi pasukan kami untuk mengesahkan spesifikasi produk, kandungan pakej dan ketersediaannya.",
    },
    "hgh-191-aa-36iu": {
      category: "KAJIAN MAKMAL",
      tagline: "HGH 191 AA 36IU — lihat pilihan pakej dan harga di rantau anda.",
      description: "HGH 191 AA 36IU dalam katalog kajian Regen. Pilih pakej untuk melihat harga di rantau anda. Hubungi pasukan kami untuk mengesahkan spesifikasi produk, kandungan pakej dan ketersediaannya.",
    },
    "glutathione": {
      category: "KAJIAN MAKMAL",
      tagline: "Glutathione 1500mg — lihat pilihan pakej dan harga di rantau anda.",
      description: "Glutathione 1500mg dalam katalog kajian Regen. Pilih pakej untuk melihat harga di rantau anda. Hubungi pasukan kami untuk mengesahkan spesifikasi produk, kandungan pakej dan ketersediaannya.",
    },
    "tirzepatide": {
      category: "KAJIAN MAKMAL",
      tagline: "Tirzepatide 10mg — lihat pilihan pakej dan harga di rantau anda.",
      description: "Tirzepatide 10mg dalam katalog kajian Regen. Pilih pakej untuk melihat harga di rantau anda. Hubungi pasukan kami untuk mengesahkan spesifikasi produk, kandungan pakej dan ketersediaannya.",
    },
    "semaglutide": {
      category: "KAJIAN MAKMAL",
      tagline: "Semaglutide 5mg — lihat pilihan pakej dan harga di rantau anda.",
      description: "Semaglutide 5mg dalam katalog kajian Regen. Pilih pakej untuk melihat harga di rantau anda. Hubungi pasukan kami untuk mengesahkan spesifikasi produk, kandungan pakej dan ketersediaannya.",
    },
    "cagrilintide": {
      category: "KAJIAN MAKMAL",
      tagline: "Cagrilintide 3mg — lihat pilihan pakej dan harga di rantau anda.",
      description: "Cagrilintide 3mg dalam katalog kajian Regen. Pilih pakej untuk melihat harga di rantau anda. Hubungi pasukan kami untuk mengesahkan spesifikasi produk, kandungan pakej dan ketersediaannya.",
    },
    "5-amino-1mq": {
      category: "KAJIAN MAKMAL",
      tagline: "5-Amino-1MQ 5mg — lihat pilihan pakej dan harga di rantau anda.",
      description: "5-Amino-1MQ 5mg dalam katalog kajian Regen. Pilih pakej untuk melihat harga di rantau anda. Hubungi pasukan kami untuk mengesahkan spesifikasi produk, kandungan pakej dan ketersediaannya.",
    },
    retatrutide: {
      category: 'LEMAK & KOMPOSISI BADAN',
      tagline: 'Agonis tiga reseptor yang dikaji untuk komposisi badan.',
      description: 'Retatrutide ialah agonis tiga reseptor (GLP-1 / GIP / glukagon). Dalam kajian, sebatian ini diteliti untuk melihat kesannya terhadap keseimbangan tenaga, isyarat selera makan dan komposisi badan. Format katalog ini ialah cartridge 10mg untuk kajian makmal.',
    },
    'cjc-1295-ipamorelin': {
      category: 'OTOT & PERTUMBUHAN',
      tagline: 'Blend analog GHRH dan ghrelin untuk kajian hormon pertumbuhan.',
      description: 'Blend CJC-1295 (No DAC), analog GHRH, dan Ipamorelin, sebatian yang merangsang pelepasan hormon pertumbuhan secara selektif. Kedua-duanya dikaji bersama untuk pola pelepasan hormon pertumbuhan yang berdenyut, recovery dan sokongan tisu tanpa lemak.',
    },
    klow80: {
      category: 'RECOVERY BLEND',
      tagline: 'Blend beberapa peptides yang dikaji untuk pembaikan dan recovery.',
      description: 'KLOW80 ialah blend beberapa peptides yang menggabungkan sebatian regeneratif dan reparatif. Blend ini dikaji untuk pembaikan tisu, kualiti kulit dan sokongan recovery secara keseluruhan dalam satu format.',
    },
    'mots-c': {
      category: 'METABOLISME & LONGEVITY',
      tagline: 'Peptide daripada mitokondria untuk kajian metabolisme.',
      description: 'MOTS-C ialah peptide yang berasal daripada mitokondria. Ia dikaji untuk peranannya dalam pengawalan metabolisme, sensitiviti insulin dan tenaga sel. Sebatian ini semakin mendapat perhatian dalam kajian metabolisme dan longevity.',
    },
    'nad-plus': {
      category: 'REGENERASI & LONGEVITY',
      tagline: 'Koenzim penting untuk tenaga dan pembaikan sel.',
      description: 'NAD+ (nicotinamide adenine dinucleotide) ialah koenzim yang penting untuk penghasilan tenaga sel dan pembaikan DNA. Ia banyak dikaji dalam bidang regenerasi dan longevity. Format katalog ini mengandungi 500mg.',
    },
    tesamorelin: {
      category: 'LEMAK & PERTUMBUHAN',
      tagline: 'Analog GHRH yang dikaji untuk lemak viseral dan hormon pertumbuhan.',
      description: 'Tesamorelin ialah analog GHRH yang distabilkan. Ia dikaji untuk melihat kesannya terhadap pengurangan lemak viseral dan rangsangan hormon pertumbuhan. Format katalog ini ialah cartridge 10mg untuk kajian makmal.',
    },
    'bpc-157': {
      category: 'RECOVERY & PEMBAIKAN TISU',
      tagline: 'Body protection compound untuk kajian pembaikan tisu.',
      description: 'BPC-157 ialah peptide gastrik stabil yang terdiri daripada 15 asid amino. Dalam kajian praklinikal, ia banyak diteliti untuk pembaikan tisu, recovery tendon dan ligamen serta kesihatan usus.',
    },
    'ghk-cu': {
      category: 'KULIT & REGENERASI',
      tagline: 'Copper peptide yang dikaji untuk kulit dan regenerasi.',
      description: 'GHK-Cu ialah copper tripeptide semula jadi. Ia dikaji untuk regenerasi kulit, sintesis kolagen dan penyembuhan luka. Format katalog ini mengandungi 100mg, khusus untuk kajian makmal.',
    },
  },
  id: {
    "semax": {
      category: "RISET LABORATORIUM",
      tagline: "Semax 10mg — lihat pilihan paket dan harga di region Anda.",
      description: "Semax 10mg dalam katalog riset Regen. Pilih paket untuk melihat harga di region Anda. Hubungi tim kami untuk memastikan spesifikasi produk, isi paket, dan ketersediaannya.",
    },
    "selank": {
      category: "RISET LABORATORIUM",
      tagline: "Selank 10mg — lihat pilihan paket dan harga di region Anda.",
      description: "Selank 10mg dalam katalog riset Regen. Pilih paket untuk melihat harga di region Anda. Hubungi tim kami untuk memastikan spesifikasi produk, isi paket, dan ketersediaannya.",
    },
    "hgh-191-aa-36iu": {
      category: "RISET LABORATORIUM",
      tagline: "HGH 191 AA 36IU — lihat pilihan paket dan harga di region Anda.",
      description: "HGH 191 AA 36IU dalam katalog riset Regen. Pilih paket untuk melihat harga di region Anda. Hubungi tim kami untuk memastikan spesifikasi produk, isi paket, dan ketersediaannya.",
    },
    "glutathione": {
      category: "RISET LABORATORIUM",
      tagline: "Glutathione 1500mg — lihat pilihan paket dan harga di region Anda.",
      description: "Glutathione 1500mg dalam katalog riset Regen. Pilih paket untuk melihat harga di region Anda. Hubungi tim kami untuk memastikan spesifikasi produk, isi paket, dan ketersediaannya.",
    },
    tirzepatide: (name) => indonesianCatalogCopy(name, 'Regen Tirze'),
    semaglutide: (name) => indonesianCatalogCopy(name, 'Regen Sema'),
    cagrilintide: (name) => indonesianCatalogCopy(name, 'Regen Cagri'),
    "5-amino-1mq": {
      category: "RISET LABORATORIUM",
      tagline: "5-Amino-1MQ 5mg — lihat pilihan paket dan harga di region Anda.",
      description: "5-Amino-1MQ 5mg dalam katalog riset Regen. Pilih paket untuk melihat harga di region Anda. Hubungi tim kami untuk memastikan spesifikasi produk, isi paket, dan ketersediaannya.",
    },
    retatrutide: {
      category: 'LEMAK & KOMPOSISI TUBUH',
      catalogAlias: 'Regen Reta',
      tagline: 'Agonis tiga reseptor yang diteliti untuk komposisi tubuh.',
      description: 'Retatrutide (Regen Reta) adalah agonis tiga reseptor, yaitu GLP-1, GIP, dan glukagon. Dalam riset, senyawa ini dipelajari untuk melihat pengaruhnya pada keseimbangan energi, sinyal nafsu makan, dan komposisi tubuh. Pilihan 10mg di katalog ini khusus untuk riset laboratorium.',
    },
    'cjc-1295-ipamorelin': {
      category: 'OTOT & PERTUMBUHAN',
      tagline: 'Blend analog GHRH dan ghrelin untuk riset hormon pertumbuhan.',
      description: 'Blend CJC-1295 (No DAC), analog GHRH, dan Ipamorelin, senyawa yang secara selektif memicu pelepasan hormon pertumbuhan. Keduanya diteliti bersama untuk pelepasan hormon pertumbuhan secara pulsatif, recovery, dan dukungan jaringan tanpa lemak.',
    },
    klow80: {
      category: 'RECOVERY BLEND',
      tagline: 'Blend beberapa peptides yang diteliti untuk perbaikan dan recovery.',
      description: 'KLOW80 adalah blend beberapa peptides yang menggabungkan senyawa regeneratif dan reparatif. Dalam riset, blend ini dipelajari untuk perbaikan jaringan, kualitas kulit, dan dukungan recovery secara keseluruhan dalam satu format.',
    },
    'mots-c': {
      category: 'METABOLISME & LONGEVITY',
      tagline: 'Peptide dari mitokondria untuk riset metabolisme.',
      description: 'MOTS-C adalah peptide yang berasal dari mitokondria. Dalam riset, senyawa ini dipelajari untuk perannya dalam pengaturan metabolisme, sensitivitas insulin, dan energi sel. MOTS-C semakin menarik perhatian dalam riset metabolisme dan longevity.',
    },
    'nad-plus': {
      category: 'REGENERASI & LONGEVITY',
      tagline: 'Koenzim penting untuk energi dan perbaikan sel.',
      description: 'NAD+ (nicotinamide adenine dinucleotide) adalah koenzim yang penting untuk produksi energi sel dan perbaikan DNA. Senyawa ini banyak dipelajari dalam riset regenerasi dan longevity. Format katalog ini mengandung 500mg.',
    },
    tesamorelin: {
      category: 'LEMAK & PERTUMBUHAN',
      catalogAlias: 'Regen Tesa',
      tagline: 'Analog GHRH yang diteliti untuk lemak viseral dan hormon pertumbuhan.',
      description: 'Tesamorelin (Regen Tesa) adalah analog GHRH yang dibuat lebih stabil. Dalam riset, senyawa ini dipelajari untuk melihat pengaruhnya terhadap lemak viseral dan pelepasan hormon pertumbuhan. Pilihan 10mg di katalog ini khusus untuk riset laboratorium.',
    },
    'bpc-157': {
      category: 'RECOVERY & PERBAIKAN JARINGAN',
      tagline: 'Body protection compound untuk riset perbaikan jaringan.',
      description: 'BPC-157 adalah peptide lambung stabil yang terdiri dari 15 asam amino. Dalam riset praklinis, senyawa ini banyak diteliti untuk perbaikan jaringan, recovery tendon dan ligamen, serta kesehatan usus.',
    },
    'ghk-cu': {
      category: 'KULIT & REGENERASI',
      tagline: 'Copper peptide yang diteliti untuk kulit dan regenerasi.',
      description: 'GHK-Cu adalah copper tripeptide yang terdapat secara alami. Dalam riset, senyawa ini dipelajari untuk regenerasi kulit, sintesis kolagen, dan penyembuhan luka. Format katalog ini mengandung 100mg, khusus untuk riset laboratorium.',
    },
  },
}

const bpcBlendCopy: Record<Language, Pick<Product, 'tagline' | 'description'>> = {
  en: {
    tagline: 'BPC-157 and TB-500 combination.',
    description: 'BPC-157 + TB-500 10mg combination, available in Basic, Cartridge, and Pen packages.',
  },
  id: {
    tagline: 'Kombinasi BPC-157 dan TB-500.',
    description: 'Varian kombinasi BPC-157 + TB-500 10mg, tersedia dalam paket Basic, Cartridge, dan Pen.',
  },
  ms: {
    tagline: 'Gabungan BPC-157 dan TB-500.',
    description: 'Varian gabungan BPC-157 + TB-500 10mg, tersedia dalam pakej Basic, Cartridge, dan Pen.',
  },
}

const retaCagriCopy: Record<Language, Pick<Product, 'tagline' | 'description'>> = {
  en: { tagline: 'Retatrutide + Cagrilintide combination.', description: 'Retatrutide 10mg + Cagrilintide 1.5mg, available in Cartridge and Pen packages.' },
  id: { tagline: 'Kombinasi Retatrutide + Cagrilintide.', description: 'Retatrutide 10mg + Cagrilintide 1,5mg, tersedia dalam paket Cartridge dan Pen.' },
  ms: { tagline: 'Gabungan Retatrutide + Cagrilintide.', description: 'Retatrutide 10mg + Cagrilintide 1.5mg, tersedia dalam pakej Cartridge dan Pen.' },
}

export function getProductCopy(product: Product, language: Language, strengthId?: string): LocalizedProduct {
  const translation = language === 'en' ? undefined : translations[language][product.slug]
  const localized = language === 'en' ? product : {
    ...product,
    ...(typeof translation === 'function' ? translation(product.name) : translation),
    dosage: product.dosage.replaceAll('clicks', 'klik'),
  }
  const strength = getProductStrengths(product).find((item) => item.id === strengthId)
  const defaultStrength = getDefaultProductStrength(product)
  if (!strength || !defaultStrength) return localized

  return {
    ...localized,
    name: strength.name,
    image: strength.image ?? product.image,
    description: localized.description.replace(
      new RegExp(`\\b${defaultStrength.mg}\\s*mg\\b`, 'g'),
      `${strength.mg}mg`,
    ),
    // A different strength must not inherit the original cartridge's click reference.
    dosage: strength.id === defaultStrength.id ? localized.dosage : '',
    ...(strength.priceKey === 'bpc-157-tb-500' ? bpcBlendCopy[language] : {}),
    ...(strength.priceKey === 'retatrutide-cagrilintide' ? { ...retaCagriCopy[language], catalogAlias: undefined } : {}),
  }
}

type CatalogCopy = {
  heading: string
  intro: string
  talkToTeam: string
  viewProduct: string
  startingPrice: string
  backToCatalog: string
  labelReference: string
  selectFormat: string
  selectStrength: string
  selectProductVariant: string
  strengthPhotoNotice: string
  orderConsultation: string
  viewImage: string
  researchOnly: string
  priceNotice: string
  photoNotice: string
  basicPhotoNotice?: string
  recommendedHeading: string
  recommendedBody: string
  readings: string
  sampleReport: string
  matchLot: string
  openReport: string
  missingReport: (sample: string) => string
  usps: [string, string, string, string]
  variants: Record<VariantId, { label: string; note: string; alt: string }>
  imageAlt: string
  formatsHeading: string
  formatsBody: string
  formats: Record<Exclude<VariantId, 'nasal'>, { name: string; body: string }>
}

export const catalogCopy: Record<Language, CatalogCopy> = {
  en: {
    readings: 'Related reading',
    sampleReport: 'Sample COA',
    matchLot: 'Match the compound, labeled content and lot number to your sample label.',
    openReport: 'View the COA for this lot',
    missingReport: (sample) => `A matching lot report for ${sample} is not listed yet.`,
    heading: 'Explore our research peptide catalog',
    intro: 'Talk to our team about your research and the catalog options for your selected region.',
    talkToTeam: 'Talk to Our Team',
    viewProduct: 'View Product',
    startingPrice: 'from',
    backToCatalog: 'Back to catalog',
    labelReference: 'Cartridge label reference (not usage guidance)',
    selectFormat: 'Choose your format',
    selectStrength: 'Choose strength (mg)',
    selectProductVariant: 'Choose your variant',
    strengthPhotoNotice: 'Illustrative photo. The label shown may differ from the selected strength.',
    orderConsultation: 'Product & Pricing Inquiry',
    viewImage: 'View',
    researchOnly: 'For laboratory research use and activity only .',
    priceNotice: 'Prices are shown in your selected currency where a catalog price is available. Ask our team to confirm final pricing, availability, shipping and any applicable taxes for your region.',
    photoNotice: 'Catalog images are illustrative. Confirm product and packaging details with our team.',
    recommendedHeading: 'More from the catalog.',
    recommendedBody: 'Explore other research peptides in the Regen catalog.',
    usps: ['Laboratory documentation', 'Batch-specific COA', 'Ask about shipping', 'Research support'],
    variants: {
      nasal: { label: 'Nasal Spray', note: 'NAD+ 1000mg in Nasal Spray format.', alt: 'NAD+ 1000mg Nasal Spray' },
      basic: { label: 'Basic Package', note: 'Ask our team to confirm Basic Package contents and product details.', alt: 'Basic Package packaging' },
      cartridge: { label: 'Cartridge Package', note: 'Refill cartridge for the compatible Regen Pen device.', alt: 'Cartridge Package packaging' },
      pen: { label: 'Pen Package', note: 'Pre-filled pen package for laboratory research.', alt: 'Pen Package packaging' },
    },
    imageAlt: 'research cartridge',
    formatsHeading: 'One quality standard. Three research formats.',
    formatsBody: 'Explore Basic Package, Cartridge Package and Pen Package. Our team can confirm package details, format compatibility and availability for your research.',
    formats: {
      basic: { name: 'Basic Package', body: 'A Basic Package option for laboratory research. Ask our team to confirm package contents and product details.' },
      cartridge: { name: 'Cartridge Package', body: 'A refill cartridge for research setups using the compatible Regen Pen device. Ask our team to confirm compatibility and product details.' },
      pen: { name: 'Pen Package', body: 'A pre-filled pen format for laboratory research. Ask our team about package contents, handling information and regional availability.' },
    },
  },
  ms: {
    readings: 'Bacaan lanjut',
    sampleReport: 'COA sampel',
    matchLot: 'Padankan nama sebatian, kandungan dan nombor lot dengan label sampel anda.',
    openReport: 'Lihat COA untuk lot ini',
    missingReport: (sample) => `Laporan lot yang sepadan untuk ${sample} belum disenaraikan.`,
    heading: 'Kenali peptides untuk kajian anda',
    intro: 'Beritahu kami tentang kajian anda. Kami boleh bantu anda semak pilihan produk untuk region anda.',
    talkToTeam: 'Tanya Kami',
    viewProduct: 'Lihat Produk',
    startingPrice: 'bermula dari',
    backToCatalog: 'Kembali ke katalog',
    labelReference: 'Info pada label cartridge (bukan panduan penggunaan)',
    selectFormat: 'Pilih format anda',
    selectStrength: 'Pilih kandungan (mg)',
    selectProductVariant: 'Pilih varian anda',
    strengthPhotoNotice: 'Gambar ilustrasi. Label pada gambar mungkin berbeza daripada kandungan yang dipilih.',
    orderConsultation: 'Tanya Produk & Harga',
    viewImage: 'Lihat',
    researchOnly: 'Untuk kegunaan dan aktiviti penyelidikan makmal sahaja.',
    priceNotice: 'Harga katalog yang tersedia dipaparkan dalam mata wang pilihan anda. Sebelum buat pesanan, semak harga akhir, produk yang tersedia, penghantaran dan cukai untuk region anda dengan kami.',
    photoNotice: 'Gambar katalog hanya sebagai rujukan. Semak detail produk dan packaging dengan kami sebelum membuat pesanan.',
    recommendedHeading: 'Lihat juga produk lain.',
    recommendedBody: 'Kenali peptides lain untuk kajian makmal dalam katalog Regen.',
    usps: ['Dokumen makmal', 'COA per batch', 'Tanya tentang penghantaran', 'Support untuk kajian'],
    variants: {
      nasal: { label: 'Nasal Spray', note: 'NAD+ 1000mg dalam format Nasal Spray.', alt: 'NAD+ 1000mg Nasal Spray' },
      basic: { label: 'Basic Package', note: 'Tanya kami tentang isi Basic Package dan detail produknya.', alt: 'gambar Basic Package' },
      cartridge: { label: 'Cartridge Package', note: 'Cartridge refill untuk Regen Pen yang serasi.', alt: 'gambar Cartridge Package' },
      pen: { label: 'Pen Package', note: 'Pen yang sudah diisi, untuk kajian makmal sahaja.', alt: 'gambar Pen Package' },
    },
    imageAlt: 'cartridge untuk kajian makmal',
    formatsHeading: 'Kualiti yang sama. Tiga format untuk kajian.',
    formatsBody: 'Pilih Basic Package, Cartridge Package atau Pen Package. Kami boleh bantu semak isi pakej, kesesuaian peranti dan produk yang tersedia untuk kajian anda.',
    formats: {
      basic: { name: 'Basic Package', body: 'Pilihan Basic Package untuk kajian makmal. Semak isi pakej dan detail produk dengan team kami.' },
      cartridge: { name: 'Cartridge Package', body: 'Cartridge refill untuk kajian makmal menggunakan Regen Pen yang serasi. Hubungi kami untuk semak kesesuaian peranti dan detail produk.' },
      pen: { name: 'Pen Package', body: 'Pen yang sudah diisi untuk kajian makmal. Tanya kami tentang isi pakej, cara pengendalian dan produk yang tersedia di region anda.' },
    },
  },
  id: {
    readings: 'Bacaan lanjutan',
    sampleReport: 'COA sampel',
    matchLot: 'Cocokkan nama senyawa, jumlah pada label, dan nomor lot dengan laporan. Hasil uji berlaku untuk sampel yang tercantum di laporan.',
    openReport: 'Lihat laporan uji lot ini',
    missingReport: (sample) => `Laporan batch untuk ${sample} belum tercantum di katalog.`,
    heading: 'Katalog peptida riset Regen di Indonesia',
    intro: 'Bandingkan senyawa, ukuran, dan pilihan paket. Harga untuk Indonesia ditampilkan dalam rupiah.',
    talkToTeam: 'Tanya Tim Kami',
    viewProduct: 'Lihat Produk',
    startingPrice: 'mulai dari',
    backToCatalog: 'Kembali ke katalog',
    labelReference: 'Info pada label cartridge (bukan petunjuk penggunaan)',
    selectFormat: 'Pilih format yang kamu butuhkan',
    selectStrength: 'Pilih ukuran (mg)',
    selectProductVariant: 'Pilih varian',
    strengthPhotoNotice: 'Foto ilustrasi. Label pada gambar bisa berbeda dari ukuran yang dipilih.',
    orderConsultation: 'Tanya Produk & Harga',
    viewImage: 'Lihat',
    researchOnly: 'Hanya untuk penggunaan dan aktivitas penelitian laboratorium.',
    priceNotice: 'Harga katalog yang tersedia ditampilkan dalam mata uang pilihanmu. Cek dulu dengan kami untuk harga akhir, produk yang bisa dipesan, pengiriman, dan pajak di region kamu.',
    photoNotice: 'Foto katalog hanya sebagai gambaran. Cek detail produk dan kemasan dengan kami sebelum memesan.',
    basicPhotoNotice: 'Foto Basic Package sebagai gambaran. Konfirmasi isi paket dan detail produk dengan tim kami.',
    recommendedHeading: 'Cek juga produk lainnya.',
    recommendedBody: 'Lihat peptides lainnya untuk riset laboratorium di katalog Regen.',
    usps: ['Dokumen lab', 'COA per batch', 'Tanya soal pengiriman', 'Support riset'],
    variants: {
      nasal: { label: 'Nasal Spray', note: 'NAD+ 1000mg dalam format Nasal Spray.', alt: 'NAD+ 1000mg Nasal Spray' },
      basic: { label: 'Basic Package', note: 'Tanyakan isi Basic Package dan detail produknya ke tim kami.', alt: 'foto Basic Package' },
      cartridge: { label: 'Cartridge Package', note: 'Cartridge refill untuk Regen Pen yang kompatibel.', alt: 'foto Cartridge Package' },
      pen: { label: 'Pen Package', note: 'Pen yang sudah terisi, untuk keperluan riset anda', alt: 'foto Pen Package' },
    },
    imageAlt: 'cartridge untuk riset laboratorium',
    formatsHeading: 'Standar kualitas yang sama. Tiga pilihan untuk riset.',
    formatsBody: 'Pilih Basic Package, Cartridge Package, atau Pen Package. Tim kami bantu cek detail paket, kecocokan perangkat, dan ketersediaannya untuk kebutuhan risetmu.',
    formats: {
      basic: { name: 'Basic Package', body: 'Pilihan Basic Package untuk kebutuhan riset laboratorium. Isi paket dan detail produknya perlu kamu konfirmasi ke tim kami.' },
      cartridge: { name: 'Cartridge Package', body: 'Cartridge refill untuk riset dengan perangkat Regen Pen yang kompatibel. Kami bantu cek kecocokan perangkat dan detail produknya.' },
      pen: { name: 'Pen Package', body: 'Pen yang sudah terisi untuk riset laboratorium. Tanyakan isi paket, cara penanganan, dan ketersediaan di region kamu ke tim kami.' },
    },
  },
}
