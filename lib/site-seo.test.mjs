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
  assert.equal(entries.length, 2 + REGIONS.length * (2 + products.length))
  assert.ok(urls.has(SITE_URL + '/id/redaksi/michael-budiman'))
  assert.equal(urls.size, entries.length)
  assert.ok(urls.has(SITE_URL + '/'))
  for (const region of REGIONS) {
    assert.ok(urls.has(`${SITE_URL}/${region.id}`))
    assert.ok(urls.has(`${SITE_URL}/${region.id}/about`))
    for (const product of products) assert.ok(urls.has(`${SITE_URL}/${region.id}/product/${product.slug}`))
  }
  for (const entry of entries) {
    assert.equal(new URL(entry.url).origin, SITE_URL)
    assert.doesNotMatch(entry.url, /\/(coa|verify|admin|api|privacy-policy|Tutorial|tutorial|retatutor|PenCartridge|Basic|basic)(\/|$)/)
    assert.equal(new URL(entry.url).search, '')
    assert.equal(entry.lastModified, undefined, 'Do not claim a new edit date on every build')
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
    assert.equal(regionMetadata(region).openGraph.siteName, SITE_NAME)
    assert.equal(regionAlternates(region).canonical, '/' + region.id)
  }
  const website = SITE_IDENTITY['@graph'].find(node => node['@type'] === 'WebSite')
  const organization = SITE_IDENTITY['@graph'].find(node => node['@type'] === 'Organization')
  assert.equal(website.name, SITE_NAME)
  assert.equal(website.alternateName[0], 'Regen')
  assert.equal(organization.name, SITE_NAME)
  assert.equal(organization.alternateName[0], 'Regen')
  assert.equal(website.url, SITE_URL + '/')
  assert.equal(website.publisher['@id'], organization['@id'])
  assert.ok(organization.sameAs.includes('https://www.tokopedia.com/regen-longevity'))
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
