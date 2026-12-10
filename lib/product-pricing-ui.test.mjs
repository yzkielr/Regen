import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import vm from 'node:vm'
import * as productData from './products.ts'
import * as pricing from './region-pricing.ts'
import { REGIONS, getRegion, regionPath } from './regions.ts'
import { priceCases, expectedLabel } from './fixtures/pricing-v2-cases.mjs'

const require = createRequire(import.meta.url)
const ts = require('typescript')
const jsxRuntime = require('react/jsx-runtime')
const variants = ['basic', 'cartridge', 'pen']
const compile = (file) => ts.transpileModule(readFileSync(new URL('../components/' + file + '.tsx', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText
const cardSource = compile('product-card')
const detailSource = compile('product-detail')
const productCopy = load(ts.transpileModule(readFileSync(new URL('./product-copy.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText, { './products': productData, './region-pricing': pricing })

function load(source, dependencies) {
  const module = { exports: {} }
  vm.runInNewContext(source, { module, exports: module.exports, Intl, require(id) {
    if (!Object.hasOwn(dependencies, id)) throw new Error('Unexpected dependency: ' + id)
    return dependencies[id]
  } })
  return module.exports
}
function nodes(node) {
  if (node == null || typeof node !== 'object') return []
  if (Array.isArray(node)) return node.flatMap(nodes)
  return [node, ...nodes(node.props?.children)]
}
function text(node) {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node !== 'object') return String(node)
  if (Array.isArray(node)) return node.map(text).join('')
  return text(node.props?.children)
}
const normalize = (node) => text(node).replace(/\s+/g, ' ').trim()
const children = (node) => [node.props?.children].flat(Infinity).filter(Boolean)
function priceAndUnit(tree) {
  const blocks = nodes(tree).filter((node) => node.type === 'div' &&
    children(node).some((child) => child.type === 'span' && normalize(child).startsWith('/ ')))
  assert.equal(blocks.length, 1)
  const spans = children(blocks[0]).filter((node) => node.type === 'span')
  return { price: normalize(spans[0]), unit: normalize(spans[1]) }
}
function fieldset(tree, legend) {
  const matches = nodes(tree).filter((node) => node.type === 'fieldset' &&
    children(node).some((child) => child.type === 'legend' && normalize(child) === legend))
  assert.equal(matches.length, 1, legend)
  return matches[0]
}
function packageButtons(tree, region) {
  return nodes(fieldset(tree, productCopy.catalogCopy[region.language].selectFormat)).filter((node) => node.type === 'button')
}
function harness(regionId) {
  let region = getRegion(regionId)
  const state = []
  let cursor = 0
  const dependencies = {
    'react/jsx-runtime': jsxRuntime,
    react: { useState(initial) {
      const index = cursor++
      if (!(index in state)) state[index] = typeof initial === 'function' ? initial() : initial
      return [state[index], (value) => { state[index] = typeof value === 'function' ? value(state[index]) : value }]
    } },
    '@/components/product-image': { ProductImage: 'ProductImage' },
    'next/link': 'RegionalLink',
    'lucide-react': { ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight', FlaskConical: 'FlaskConical', FileCheck2: 'FileCheck2', Truck: 'Truck', Headset: 'Headset', MessageCircle: 'MessageCircle' },
    '@/components/consultation-button': { ConsultationButton: 'ConsultationButton' },
    '@/components/region-provider': { useRegion: () => ({ region, language: region.language, href: (path) => regionPath(region.id, path) }) },
    '@/lib/products': productData, '@/lib/product-copy': productCopy, '@/lib/region-pricing': pricing,
  }
  const { ProductCard } = load(cardSource, dependencies)
  const { ProductDetail } = load(detailSource, dependencies)
  return {
    get region() { return region },
    setRegion(id) { region = getRegion(id) },
    card(product) { return ProductCard({ product }) },
    detail(product) { cursor = 0; return ProductDetail({ product }) },
  }
}
function selectStrength(h, product, item) {
  let tree = h.detail(product)
  if (item.strengthId) {
    const copy = productCopy.catalogCopy[h.region.language]
    const options = productData.getProductStrengths(product)
    const option = options.find((option) => option.id === item.strengthId)
    const legend = options.some((option) => option.label) ? copy.selectProductVariant : copy.selectStrength
    const label = option.label ?? `${option.mg} mg`
    const button = nodes(fieldset(tree, legend)).find((node) => node.type === 'button' && normalize(node) === label)
    assert.ok(button, item.priceKey)
    button.props.onClick()
    tree = h.detail(product)
  }
  return tree
}
function assertPrimary(tree, region, item, index) {
  const copy = productCopy.catalogCopy[region.language]
  assert.deepEqual(priceAndUnit(tree), { price: expectedLabel(region, item, index), unit: '/ ' + copy.variants[variants[index]].label.toLowerCase() })
  assert.doesNotMatch(normalize(tree), /voucher|after discount|#VALUE!|\bNaN\b|\bFDA\b|EGRIFTA/i)
  const product = productData.products.find((product) => product.slug === item.productSlug)
  const name = productData.getProductStrengths(product).find((strength) => strength.id === item.strengthId)?.name ?? product.name
  const inquiry = nodes(tree).find((node) => node.type === 'ConsultationButton')
  assert.equal(inquiry.props.productName, name + ' — ' + copy.variants[variants[index]].label)
}

test('all 112 catalog/recommendation cards show the lowest priced package in the selected currency', () => {
  assert.equal(productData.products.length, 16)
  for (const region of REGIONS) {
    const h = harness(region.id)
    const copy = productCopy.catalogCopy[region.language]
    for (const product of productData.products) {
      const item = priceCases.find((item) => item.priceKey === product.slug)
      const index = item.prices[region.id].flatMap((amount,index)=>amount===null?[]:[{amount,index}]).sort((a,b)=>a.amount-b.amount)[0].index
      const card = h.card(product)
      assert.equal(card.props.href, '/' + region.id + '/product/' + product.slug)
      assert.deepEqual(priceAndUnit(card), {
        price: copy.startingPrice + ' ' + expectedLabel(region, item, index),
        unit: '/ ' + copy.variants[variants[index]].label.toLowerCase(),
      }, region.id + '/' + product.slug)
      assert.doesNotMatch(normalize(card), /voucher|after discount|#VALUE!|\bNaN\b|\bFDA\b/i)
    }
  }
})

test('all displayed standard package prices match the sheet and owner additions', () => {
  let checked = 0
  for (const region of REGIONS) {
    for (const item of priceCases) {
      const product = productData.products.find((product) => product.slug === item.productSlug)
      const h = harness(region.id)
      let tree = selectStrength(h, product, item)
      const expectedName = item.strengthId
        ? productData.getProductStrengths(product).find((strength) => strength.id === item.strengthId).name
        : product.name
      const familyHeadings = {
        retatrutide: 'Regen Reta (Retatrutide)', tesamorelin: 'Regen Tesa (Tesamorelin)',
        cagrilintide: 'Regen Cagri (Cagrilintide) 3 mg', semaglutide: 'Regen Sema (Semaglutide) 5 mg',
        tirzepatide: 'Regen Tirze (Tirzepatide) 10 mg',
      }
      const heading = region.id === 'id' && item.strengthId !== 'cagri' ? familyHeadings[product.slug] : undefined
      const labeledName = productCopy.catalogUnits(expectedName) + (product.labelContent ? ' ' + product.labelContent : '')
      assert.equal(normalize(nodes(tree).find((node) => node.type === 'h1')), heading ?? labeledName)
      for (let index = 0; index < 3; index++) {
        const buttons = packageButtons(tree, region)
        const hiddenBasic = index === 0 && item.priceKey === 'retatrutide-cagrilintide'
        const copy = productCopy.catalogCopy[region.language]
        const button = buttons.find(button => normalize(children(button)[0]) === copy.variants[variants[index]].label)
        if (hiddenBasic) { assert.equal(button, undefined); continue }
        assert.ok(button, item.priceKey + '/' + variants[index])
        const spans = children(button)
        assert.equal(normalize(spans[1]), expectedLabel(region, item, index), region.id + '/' + item.priceKey + '/' + variants[index])
        const disabled = item.unavailableFormats?.includes(variants[index]) || (index > 0 && ['semax', 'selank'].includes(item.productSlug)) ||
          (index === 0 && (item.priceKey === 'cagrilintide' || (region.id === 'id' && [9,22,23].includes(item.row))))
        assert.equal(button.props.disabled, disabled)
        const before = priceAndUnit(tree)
        button.props.onClick()
        tree = h.detail(product)
        if (disabled) assert.deepEqual(priceAndUnit(tree), before)
        else assertPrimary(tree, region, item, index)
        checked++
      }
    }
  }
  assert.equal(checked, 518)
})

test('the Indonesian Reta catalog links only the selected sample lot as visitors change sizes', () => {
  const product = productData.getProduct('retatrutide')
  const h = harness('id')
  for (const [strengthId, lot, href, laboratory] of [
    ['10mg', '01.17', '/coa/retatrutide-10mg', 'Vanguard Laboratory'],
    ['20mg', null, null],
    ['60mg', 'LREGENRT03', '/coa/retatrutide-60mg', 'Janoshik'],
    ['cagri', null, null],
  ]) {
    const tree = selectStrength(h, product, { strengthId })
    const reports = nodes(tree).filter((node) => node.type === 'a' && node.props.href.startsWith('/coa/'))
    assert.deepEqual(reports.map((node) => node.props.href), href ? [href] : [])
    assert.ok(normalize(tree).includes(strengthId === 'cagri' ? 'Retatrutide + Cagrilintide 10 mg + 1.5 mg asli?' : 'Regen Reta asli?'))
    if (lot) {
      assert.ok(normalize(tree).includes('Lot ' + lot))
      assert.ok(normalize(tree).includes(laboratory))
      assert.equal(normalize(reports[0]), 'Lihat laporan uji lot ini')
    } else {
      assert.match(normalize(tree), /belum tercantum/)
      assert.doesNotMatch(normalize(tree), /Vanguard Laboratory|Janoshik/)
    }
  }
})

test('every catalog selection uses its own documented sample or a localized missing-report message', () => {
  const reports = {
    'bpc-157': ['bpc-157', 'LREGENBP03'], 'bpc-157-tb-500': ['bpc-157-tb-500', 'LREGENBT05'],
    'ghk-cu': ['ghk-cu', 'LREGENGC05'], klow80: ['klow80', 'LREGENKL04'],
    'nad-plus': ['nad-plus', 'LREGENNA08'], 'nad-plus-1000mg': ['nad-plus', 'LREGENNA08'],
    retatrutide: ['retatrutide-10mg', '01.17'], 'retatrutide-60mg': ['retatrutide-60mg', 'LREGENRT03'],
    semaglutide: ['semaglutide', 'LREGENSG06'], semax: ['semax', 'LREGENSX03'],
    'tesamorelin-20mg': ['tesamorelin', 'LREGENTE03'], tirzepatide: ['tirzepatide', 'LREGENRT03'],
  }
  const missing = { id: 'belum tercantum', en: 'not listed yet', ms: 'belum disenaraikan' }
  for (const region of REGIONS) {
    const h = harness(region.id)
    for (const item of priceCases) {
      const product = productData.getProduct(item.productSlug)
      const tree = selectStrength(h, product, item)
      const anchors = nodes(tree).filter((n) => n.type === 'a' && n.props.href.startsWith('/coa/'))
      const officialContact = nodes(tree).some((n) => n.props.href === '/id/about#official-regen-contact')
      assert.equal(officialContact, region.id === 'id', item.priceKey)
      const report = reports[item.priceKey]
      assert.deepEqual(anchors.map((a) => a.props.href), report ? ['/coa/' + report[0]] : [], item.priceKey)
      assert.ok(normalize(tree).includes(report ? 'Lot ' + report[1] : missing[region.language]), item.priceKey)
    }
  }
})

test('package photos select the same published price and cannot select a sold-out package', () => {
  for (const item of priceCases) {
    const product = productData.products.find((product) => product.slug === item.productSlug)
    const h = harness('id')
    let tree = selectStrength(h, product, item)
    for (const [photoIndex, variantIndex] of [1,2,0].entries()) {
      const photos = nodes(tree).filter((node) => node.type === 'button' && node.props['aria-label'])
      if (variantIndex === 0 && item.priceKey === 'retatrutide-cagrilintide') continue
      const button = photos[photoIndex]
      const before = priceAndUnit(tree)
      button.props.onClick()
      tree = h.detail(product)
      if (button.props.disabled) assert.deepEqual(priceAndUnit(tree), before)
      else assertPrimary(tree, h.region, item, variantIndex)
    }
  }
})

test('switching region preserves strength and applies IDR discounts or the foreign currency price', () => {
  for (const item of priceCases) {
    const product = productData.products.find((product) => product.slug === item.productSlug)
    const h = harness('id')
    let tree = selectStrength(h, product, item)
    const index = ['semax','selank'].includes(item.productSlug) ? 0 : 2
    const label = productCopy.catalogCopy[h.region.language].variants[variants[index]].label
    packageButtons(tree, h.region).find(button => normalize(children(button)[0]) === label).props.onClick()
    for (const region of REGIONS) {
      h.setRegion(region.id)
      tree = h.detail(product)
      assertPrimary(tree, region, item, index)
    }
  }
})

test('BPC blend switches its identity and prices without inheriting the single-product label reference', () => {
  const product = productData.products.find((product) => product.slug === 'bpc-157')
  const blend = priceCases.find((item) => item.priceKey === 'bpc-157-tb-500')
  const original = priceCases.find((item) => item.priceKey === 'bpc-157')
  for (const region of REGIONS) {
    const h = harness(region.id)
    const copy = productCopy.catalogCopy[region.language]
    let tree = selectStrength(h, product, blend)
    assert.equal(normalize(nodes(tree).find((node) => node.type === 'h1')), 'BPC-157 + TB-500 10 mg')
    assert.doesNotMatch(normalize(tree), /0\.5\s*mg|200\s*(clicks|klik)|nullmg|undefined/)
    assert.ok(normalize(tree).includes(copy.photoNotice))
    for (const index of [0,1,2]) {
      packageButtons(tree, region)[index].props.onClick()
      tree = h.detail(product)
      assertPrimary(tree, region, blend, index)
    }
    tree = selectStrength(h, product, original)
    assert.equal(normalize(nodes(tree).find((node) => node.type === 'h1')), 'BPC-157 10 mg')
    assert.ok(normalize(tree).includes('0.5 mg'))
    assertPrimary(tree, region, original, 2)
  }
})

test('unknown product pricing stays an inquiry without a starting-price claim', () => {
  for (const region of REGIONS) {
    const h = harness(region.id)
    const product = { ...productData.products[0], slug: 'unpriced-test' }
    const card = h.card(product)
    const expected = region.language === 'en' ? 'Request ' + region.currency + ' pricing' : 'Tanya harga ' + region.currency
    assert.equal(priceAndUnit(card).price, expected)
    let tree = h.detail(product)
    for (let i = 0; i < 3; i++) {
      packageButtons(tree, region)[i].props.onClick()
      tree = h.detail(product)
      assert.equal(priceAndUnit(tree).price, expected)
    }
  }
})


test('NAD+ 1000mg Nasal Spray follows Cartridge pricing and preserves its format across regions', () => {
  const product = productData.products.find(p => p.slug === 'nad-plus')
  const thousand = priceCases.find(p => p.priceKey === 'nad-plus-1000mg')
  const fiveHundred = priceCases.find(p => p.priceKey === 'nad-plus')
  const h = harness('id')
  let tree = selectStrength(h, product, thousand)
  const nasal = packageButtons(tree, h.region).find(b => normalize(children(b)[0]) === 'Nasal Spray')
  assert.ok(nasal)
  assert.equal(normalize(children(nasal)[1]), expectedLabel(h.region, thousand, 1))
  nasal.props.onClick()
  for (const region of REGIONS) {
    h.setRegion(region.id)
    tree = h.detail(product)
    assert.deepEqual(priceAndUnit(tree), {price: expectedLabel(region, thousand, 1), unit:'/ nasal spray'})
    assert.equal(nodes(tree).find(n => n.type === 'ConsultationButton').props.productName, 'NAD+ 1000mg \u2014 Nasal Spray')
    assert.doesNotMatch(normalize(tree), /200 (clicks|klik)/)
    assert.equal(nodes(tree).some((n) => n.type === 'a' && n.props.href.startsWith('/coa/')), false)
    assert.equal(pricing.getRegionalPriceAmount(region.id, 'nad-plus-1000mg', 'nasal'), thousand.prices[region.id][1])
  }
  tree = selectStrength(h, product, fiveHundred)
  assert.equal(packageButtons(tree, h.region).some(b => normalize(children(b)[0]) === 'Nasal Spray'), false)
  assert.equal(pricing.isRegionalVariantSelectable(h.region.id, 'nad-plus', 'nasal'), false)
})

test('Cagrilintide uses the current 3mg identity and combination copy does not inherit single Retatrutide claims', () => {
  const cagri = productData.products.find(p => p.slug === 'cagrilintide')
  const reta = productData.products.find(p => p.slug === 'retatrutide')
  const combo = priceCases.find(p => p.priceKey === 'retatrutide-cagrilintide')
  for (const region of REGIONS) {
    const h = harness(region.id)
    const tree = h.detail(cagri)
    assert.match(normalize(tree), /Cagrilintide\)? 3\s?mg/)
    assert.doesNotMatch(normalize(tree), /Cagrilintide\)? 5\s?mg/)
    assert.equal(packageButtons(tree, region).length, 3)
    const combined = selectStrength(h, reta, combo)
    assert.equal(packageButtons(combined, region).length, 2)
    assert.match(normalize(combined), /Retatrutide \+ Cagrilintide 10\s?mg \+ 1\.5\s?mg/)
    assert.doesNotMatch(normalize(combined), /200 (clicks|klik)|triple-receptor|agonis tiga/i)
  }
})
