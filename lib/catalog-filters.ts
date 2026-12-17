import { getProductStrengths, type Product } from './products'
import type { Language } from './regions'

// Research topics may overlap. Keep one product card per family, including blends.
export const catalogTopics = [
  {
    id: 'weight', name: { id: 'Berat badan', ms: 'Berat badan', en: 'Weight' },
    slugs: ['retatrutide', 'tesamorelin', 'tirzepatide', 'semaglutide', 'cagrilintide'],
  },
  {
    id: 'skin', name: { id: 'Kecantikan & kulit', ms: 'Kecantikan & kulit', en: 'Beauty & skin' },
    slugs: ['ghk-cu', 'glutathione', 'klow80'],
  },
  {
    id: 'muscle', name: { id: 'Otot', ms: 'Otot', en: 'Muscle' },
    slugs: ['cjc-1295-ipamorelin', 'hgh-191-aa-36iu'],
  },
  {
    id: 'recovery', name: { id: 'Recovery & perbaikan jaringan', ms: 'Pemulihan & pembaikan tisu', en: 'Recovery & tissue repair' },
    slugs: ['bpc-157', 'klow80', 'ghk-cu'],
  },
  {
    id: 'metabolism', name: { id: 'Energi & metabolisme', ms: 'Tenaga & metabolisme', en: 'Energy & metabolism' },
    slugs: ['mots-c', 'nad-plus', '5-amino-1mq', 'retatrutide'],
  },
  {
    id: 'neuro', name: { id: 'Sistem saraf', ms: 'Sistem saraf', en: 'Nervous system' },
    slugs: ['semax', 'selank'],
  },
] satisfies { id: string; name: Record<Language, string>; slugs: string[] }[]

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function normalizeUnits(value: string) {
  return value.toLowerCase().replaceAll(',', '.').replace(/(\d)\s+(mg|iu)\b/g, '$1$2')
}

export function matchesCatalogSearch(product: Product, query: string) {
  const terms = normalizeUnits(query).replace(/^regen\b/, '').split(/\s+/).filter(Boolean)
  const names = [product.name, product.slug, ...getProductStrengths(product).flatMap(s => [s.name, s.label ?? ''])]
  return names.some(name => {
    const key = normalize(name)
    const sizes: string[] = normalizeUnits(name).match(/\d+(?:\.\d+)?(?:mg|iu)\b/g) ?? []
    return terms.every(term => /^\d+(?:\.\d+)?(?:mg|iu)$/.test(term) ? sizes.includes(term) : key.includes(normalize(term)))
  })
}
