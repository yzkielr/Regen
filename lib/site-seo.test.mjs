import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import vm from 'node:vm'
import { REGIONS } from './regions.ts'
import { products } from './products.ts'

const require = createRequire(import.meta.url)
const ts = require('typescript')
const cache = new Map()
function load(file) {
  if (cache.has(file)) return cache.get(file)
  const source = readFileSync(new URL('../' + file, import.meta.url), 'utf8')
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const module = { exports: {} }
  vm.runInNewContext(compiled, { module, exports: module.exports, URL, require(id) {
    assert.ok(id.startsWith('@/lib/') || id.startsWith('./'), 'Unexpected dependency: ' + id)
    return load((id.startsWith('./') ? 'lib/' + id.slice(2) : id.slice(2)) + '.ts')
  } })
  cache.set(file, module.exports)
  return module.exports
}

const { SITE_URL, SITE_NAME, SITE_IDENTITY } = load('lib/site-seo.ts')

test('sitemap discovers every public catalog URL and excludes unlisted or private pages', () => {
  const entries = load('app/sitemap.ts').default()
  const urls = new Set(entries.map(entry => entry.url))
  assert.equal(entries.length, 2 + REGIONS.length * (3 + products.length))
  assert.ok(urls.has(SITE_URL + '/id/redaksi/michael-budiman'))
  assert.equal(urls.size, entries.length)
  assert.ok(urls.has(SITE_URL + '/'))
  for (const region of REGIONS) {
    assert.ok(urls.has(`${SITE_URL}/${region.id}`))
    assert.ok(urls.has(`${SITE_URL}/${region.id}/about`))
    assert.ok(urls.has(`${SITE_URL}/${region.id}/catalog`))
    for (const product of products) assert.ok(urls.has(`${SITE_URL}/${region.id}/product/${product.slug}`))
  }
  for (const entry of entries) {
    assert.equal(new URL(entry.url).origin, SITE_URL)
    assert.doesNotMatch(entry.url, /\/(coa|verify|admin|api|privacy-policy|Tutorial|tutorial|retatutor|PenCartridge|Basic|basic)(\/|$)/)
    assert.equal(new URL(entry.url).search, '')
    if (entry.url === SITE_URL + '/id/product/cagrilintide') assert.equal(entry.lastModified, '2026-12-18')
    else if (['klow80', 'cjc-1295-ipamorelin', 'retatrutide'].some(slug => entry.url === `${SITE_URL}/id/product/${slug}`)) assert.equal(entry.lastModified, '2026-12-23')
    else if (entry.url === SITE_URL + '/id/catalog' || ['ghk-cu', 'hgh-191-aa-36iu', 'mots-c'].some(slug => entry.url === `${SITE_URL}/id/product/${slug}`)) assert.equal(entry.lastModified, '2026-12-22')
    else if ([SITE_URL + '/id/product/bpc-157', SITE_URL + '/id/product/glutathione'].includes(entry.url)) assert.equal(entry.lastModified, '2026-12-21')
    else if (entry.url === SITE_URL + '/' || entry.url.includes('/id/product/')) assert.equal(entry.lastModified, '2026-12-10')
    else assert.equal(entry.lastModified, entry.url.includes('/product/') ? '2026-12-08' : undefined)
  }
  assert.deepEqual(Array.from(load('app/robots.ts').default().sitemap), [SITE_URL + '/sitemap.xml', SITE_URL + '/articles/sitemap.xml'])
})

test('language alternatives are reciprocal and product fallbacks retain the same product', () => {
  const entries = load('app/sitemap.ts').default()
  const byUrl = new Map(entries.map(entry => [entry.url, entry]))
  const { regionAlternates, regionMetadata } = load('lib/region-metadata.ts')
  for (const entry of entries) {
    if (entry.url === SITE_URL + '/id/redaksi/michael-budiman') {
      assert.deepEqual(Object.entries(entry.alternates.languages), [['id-ID', entry.url]])
    } else {
      assert.equal(Object.keys(entry.alternates.languages).length, 8)
    }
    for (const target of Object.values(entry.alternates.languages)) {
      assert.ok(byUrl.has(target), target)
      assert.deepEqual(byUrl.get(target).alternates.languages, entry.alternates.languages)
      const product = entry.url.split('/product/')[1]
      if (product) assert.equal(target.split('/product/')[1], product)
    }
  }
  const catalogTitles = { id: 'Katalog Peptide Riset Indonesia', eu: 'Research Peptides for the European Union' }
  for (const region of REGIONS) {
    const title = `${SITE_NAME} | ${catalogTitles[region.id] ?? region.name}`
    assert.equal(regionMetadata(region).title, title)
    assert.equal(regionMetadata(region).openGraph.title, title)
    assert.equal(regionMetadata(region).openGraph.siteName, 'Regen')
    assert.equal(regionAlternates(region).canonical, '/' + region.id)
  }
  const website = SITE_IDENTITY['@graph'].find(node => node['@type'] === 'WebSite')
  const organization = SITE_IDENTITY['@graph'].find(node => node['@type'] === 'Organization')
  assert.equal(website.name, 'Regen')
  assert.equal(website.alternateName[0], SITE_NAME)
  assert.equal(organization.name, SITE_NAME)
  assert.equal(organization.alternateName[0], 'Regen')
  assert.equal(website.url, SITE_URL + '/')
  assert.equal(website.publisher['@id'], organization['@id'])
  assert.ok(organization.sameAs.includes('https://www.tokopedia.com/regen-longevity'))
  assert.ok(organization.sameAs.includes('https://www.tokopedia.com/regen-tides'))
  assert.ok(organization.sameAs.includes('https://www.tiktok.com/@regentides'))
  assert.ok(organization.sameAs.includes('https://www.threads.com/@regenlongevity.id'))
})

test('Indonesian catalog aliases identify the same compound across its available strengths', () => {
  const { getProductCopy } = load('lib/product-copy.ts')
  const { getProduct, getProductStrengths } = load('lib/products.ts')
  for (const [slug, alias] of Object.entries({ retatrutide: 'Reta', tesamorelin: 'Tesa', cagrilintide: 'Cagri', semaglutide: 'Sema', tirzepatide: 'Tirze' })) {
    const product = getProduct(slug)
    for (const strength of [undefined, ...getProductStrengths(product)]) {
      const id = getProductCopy(product, 'id', strength?.id)
      if (strength?.priceKey === 'retatrutide-cagrilintide') {
        assert.equal(id.catalogAlias, undefined)
        assert.ok(id.description.includes('Cagrilintide'))
      } else {
        assert.equal(id.catalogAlias, `Regen ${alias}`)
        assert.ok(id.description.includes(id.catalogAlias))
      }
      assert.equal(id.name, strength?.name ?? product.name)
    }
    assert.equal(getProductCopy(product, 'en').catalogAlias, undefined)
    assert.equal(getProductCopy(product, 'ms').catalogAlias, undefined)
  }
})

test('Indonesian branded catalog text follows the current product name when a size changes', () => {
  const { getProductCopy } = load('lib/product-copy.ts')
  const { getProduct } = load('lib/products.ts')
  for (const slug of ['cagrilintide', 'semaglutide', 'tirzepatide']) {
    const product = getProduct(slug)
    const renamed = { ...product, name: 'Nama baru dari katalog' }
    for (const item of [product, renamed]) {
      const copy = getProductCopy(item, 'id')
      assert.ok(copy.tagline.startsWith(item.name + ' — '))
      assert.ok(copy.description.startsWith(`${item.name} (${copy.catalogAlias})`))
    }
  }
})

test('regional catalog metadata uses labeled units, distinct formulations and the available package formats', () => {
  const { getCatalogOverview } = load('lib/product-copy.ts')
  const { getProduct, catalogProducts } = load('lib/products.ts')
  assert.deepEqual(Array.from(catalogProducts, (p) => p.slug), [
    '5-amino-1mq', 'bpc-157', 'cagrilintide', 'cjc-1295-ipamorelin', 'ghk-cu', 'glutathione',
    'hgh-191-aa-36iu', 'klow80', 'mots-c', 'nad-plus', 'retatrutide', 'selank', 'semaglutide',
    'semax', 'tesamorelin', 'tirzepatide',
  ])
  for (const region of REGIONS) {
    const overview = (slug) => getCatalogOverview(getProduct(slug), region)
    const titles = new Set(catalogProducts.map((p) => getCatalogOverview(p, region).title))
    assert.equal(titles.size, catalogProducts.length)
    for (const title of titles) {
      assert.ok(title.endsWith('| Regen ' + region.nativeName))
      assert.equal(title.match(/\bRegen\b/g)?.length, 1)
      assert.equal(title.startsWith('Jual '), region.id === 'id')
    }
    if (region.id === 'id') {
      assert.equal(overview('retatrutide').title, 'Jual Reta 10 mg, 20 mg, dan 60 mg | Regen Indonesia')
      assert.equal(overview('retatrutide').heading, 'Regen Reta (Retatrutide)')
      assert.match(overview('retatrutide').description, /10 mg, 20 mg, dan 60 mg.*harga dan kemasan.*nomor lot.*COA/)
      assert.equal(overview('cagrilintide').title, 'Jual Cagri (Cagrilintide) 3 mg | Regen Indonesia')
      assert.equal(overview('bpc-157').title, 'Jual BPC (BPC-157) 10 mg | Regen Indonesia')
      assert.equal(overview('bpc-157').heading, 'BPC-157')
      assert.equal(overview('glutathione').title, 'Jual Gluta (Glutathione) 1500 mg | Regen Indonesia')
      assert.equal(overview('glutathione').heading, 'Glutathione')
      assert.equal(overview('ghk-cu').title, 'Jual GHK-Cu (Copper Peptide) 50 mg dan 100 mg | Regen Indonesia')
      assert.equal(overview('hgh-191-aa-36iu').title, 'Jual HGH 191 AA (Human Growth Hormone) 36 IU | Regen Indonesia')
      assert.match(overview('mots-c').description, /10 mg, 30 mg, dan 40 mg.*nomor lot, serta COA sesuai varian/)
      assert.match(overview('mots-c').description, /Cari MOTS asli\?/)
      assert.match(overview('ghk-cu').description, /Cari GHK asli\?/)
      assert.equal(overview('klow80').title, 'Jual KLOW (KLOW80) 80 mg | Regen Indonesia')
      assert.match(overview('klow80').description, /Cari KLOW asli\?/)
      assert.equal(overview('cjc-1295-ipamorelin').title, 'Jual CJC-1295 (No DAC) 5 mg + Ipamorelin 5 mg | Regen Indonesia')
      assert.match(overview('cjc-1295-ipamorelin').description, /Cari CJC asli\?/)
      assert.equal(overview('semax').title, 'Jual Semax 10 mg | Regen Indonesia')
    }
    assert.match(overview('hgh-191-aa-36iu').title, /36 IU/)
    assert.match(overview('cjc-1295-ipamorelin').title, /5 mg \+ Ipamorelin 5 mg/)
    assert.match(overview('klow80').title, /80 mg/)
    assert.match(overview('mots-c').title, /10 mg.*30 mg.*40 mg/)
    assert.match(overview('retatrutide').title, /10 mg.*20 mg.*60 mg/)
    assert.doesNotMatch(overview('retatrutide').title, /1\.5 mg/)
    assert.match(overview('retatrutide').intro, /Cagrilintide 10 mg \+ 1\.5 mg/)
    assert.match(overview('bpc-157').intro, /BPC-157 \+ TB-500 10 mg/)
    assert.match(overview('semax').description, /Basic/)
    assert.doesNotMatch(overview('semax').description, /Cartridge|Pen/)
    assert.doesNotMatch(overview('cagrilintide').description, /Basic/)
    assert.match(overview('nad-plus').description, /Nasal Spray/)
  }
})
