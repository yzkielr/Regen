'use client'

import { useRef, useState, type PointerEvent } from 'react'
import { ArrowLeft, ArrowRight, Brain, Dumbbell, HeartPulse, LayoutGrid, Scale, Search, Sparkles, Zap } from 'lucide-react'
import { ProductCard } from '@/components/product-card'
import { useRegion } from '@/components/region-provider'
import { Button } from '@/components/ui/button'
import { catalogTopics, matchesCatalogSearch } from '@/lib/catalog-filters'
import { catalogCopy } from '@/lib/product-copy'
import { catalogProducts, products, type Product } from '@/lib/products'

const pageSize = 9
const orderedProducts = [...catalogProducts].sort((a, b) =>
  Number(b.slug === 'retatrutide') - Number(a.slug === 'retatrutide'),
)
const icons = { all: LayoutGrid, weight: Scale, skin: Sparkles, muscle: Dumbbell, recovery: HeartPulse, metabolism: Zap, neuro: Brain }
const copy = {
  id: {
    title: 'Produk Regen', category: 'Kategori', all: 'Semua produk', search: 'Cari', placeholder: 'Cari nama produk',
    empty: 'Produk tidak ditemukan', reset: 'Tampilkan semua produk', prev: 'Sebelumnya', next: 'Berikutnya',
    page: 'Halaman', count: 'produk', more: 'Jelajahi produk lainnya',
  },
  ms: {
    title: 'Produk Regen', category: 'Kategori', all: 'Semua produk', search: 'Cari', placeholder: 'Cari nama produk',
    empty: 'Tiada produk ditemui', reset: 'Paparkan semua produk', prev: 'Sebelumnya', next: 'Seterusnya',
    page: 'Halaman', count: 'produk', more: 'Terokai produk lain',
  },
  en: {
    title: 'Regen products', category: 'Category', all: 'All products', search: 'Search', placeholder: 'Search by product name',
    empty: 'No products found', reset: 'Show all products', prev: 'Previous', next: 'Next',
    page: 'Page', count: 'products', more: 'Explore more products',
  },
}

export function CatalogBrowser() {
  const { language } = useRegion()
  const text = copy[language]
  const info = catalogCopy[language]
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const results = useRef<HTMLDivElement>(null)
  const matches = orderedProducts.filter(product => matchesCatalogSearch(product, query.trim()))
  const groups = [
    { id: 'all', label: text.all, items: matches },
    ...catalogTopics.map(topic => ({
      id: topic.id, label: topic.name[language], items: matches.filter(product => topic.slugs.includes(product.slug)),
    })),
  ]
  const active = groups.find(group => group.id === category) ?? groups[0]
  const pages = Math.ceil(active.items.length / pageSize)
  const visible = active.items.slice((page - 1) * pageSize, page * pageSize)
  const others = products.filter(product => !visible.includes(product))

  function chooseCategory(id: string) {
    setCategory(id)
    setPage(1)
    if (results.current && results.current.getBoundingClientRect().top < 64) {
      results.current.scrollIntoView({ block: 'start' })
    }
  }

  function focusResults() {
    results.current?.focus({ preventScroll: true })
    results.current?.scrollIntoView({ block: 'start' })
  }

  function changePage(number: number) {
    setPage(number)
    focusResults()
  }

  return (
    <div className="relative mx-auto -mt-8 max-w-6xl rounded-t-3xl bg-background px-4 pt-6 pb-12 sm:-mt-12 sm:w-[calc(100%-3rem)] sm:px-7 sm:pt-8 lg:px-9">
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="heading-gradient font-display text-2xl font-bold tracking-tight sm:text-3xl">{text.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{info.researchOnly}</p>
        </div>
        <form role="search" className="flex h-12 items-center gap-2 rounded-full border border-input pr-1 pl-4 focus-within:ring-2 focus-within:ring-primary sm:w-2/5"
          onSubmit={event => { event.preventDefault(); focusResults() }}>
          <Search aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <input type="search" aria-label={text.placeholder} placeholder={text.placeholder} value={query}
            onChange={event => { setQuery(event.target.value); setPage(1) }}
            className="min-w-0 flex-1 bg-transparent outline-none sm:text-sm" />
          <Button type="submit" className="h-9 rounded-full px-5">{text.search}</Button>
        </form>
      </div>

      <div className="mt-5 grid items-start gap-5 sm:mt-8 md:grid-cols-[12rem_minmax(0,1fr)] lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-8">
        <aside className="md:sticky md:top-24">
          <label className="flex items-center gap-3 text-sm font-medium md:hidden">
            {text.category}
            <select className="h-11 min-w-0 flex-1 rounded-lg border border-input bg-background px-2 text-primary"
              value={category} onChange={event => chooseCategory(event.target.value)}>
              {groups.map(group => <option key={group.id} value={group.id}>{group.label} ({group.items.length})</option>)}
            </select>
          </label>
          <div className="hidden md:block">
            <h2 className="mb-3 font-display text-lg font-semibold">{text.category}</h2>
            {groups.map(group => {
              const Icon = icons[group.id as keyof typeof icons]
              return (
                <button type="button" key={group.id} aria-pressed={category === group.id}
                  onClick={() => chooseCategory(group.id)}
                  className="flex min-h-12 w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm text-muted-foreground transition-colors hover:bg-secondary/50 aria-pressed:bg-secondary aria-pressed:font-semibold aria-pressed:text-primary">
                  <Icon className="size-4 shrink-0" aria-hidden />
                  {group.label}
                  <span className="ml-auto text-xs tabular-nums">{group.items.length}</span>
                </button>
              )
            })}
          </div>
        </aside>

        <div ref={results} tabIndex={-1} className="min-w-0 outline-none">
          <p className="sr-only" role="status">{active.label} · {active.items.length} {text.count} {pages > 1 && text.page + ' ' + page}</p>
          {visible.length ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
              {visible.map(product => <ProductCard key={product.slug} product={product} />)}
            </div>
          ) : (
            <div className="py-16 text-center">
              <h3 className="font-display text-xl font-semibold">{text.empty}</h3>
              <Button variant="link" onClick={() => { setQuery(''); chooseCategory('all') }}>{text.reset}</Button>
            </div>
          )}
          {pages > 1 && (
            <nav aria-label={text.page} className="mt-8 flex items-center justify-between gap-1 border-t border-border pt-5">
              <Button variant="ghost" disabled={page === 1} aria-label={text.prev} onClick={() => changePage(page - 1)}>
                <ArrowLeft /><span className="hidden sm:inline">{text.prev}</span>
              </Button>
              <div className="flex gap-1">
                {Array.from({ length: pages }, (_, i) => (
                  <Button key={i} size="icon-lg" variant={page === i + 1 ? 'default' : 'ghost'}
                    aria-current={page === i + 1 ? 'page' : undefined} aria-label={text.page + ' ' + (i + 1)}
                    onClick={() => changePage(i + 1)}>{i + 1}</Button>
                ))}
              </div>
              <Button variant="ghost" disabled={page === pages} aria-label={text.next} onClick={() => changePage(page + 1)}>
                <span className="hidden sm:inline">{text.next}</span><ArrowRight />
              </Button>
            </nav>
          )}
        </div>
      </div>

      {visible.length > 0 && others.length > 0 && <MoreProducts key={visible.map(p => p.slug).join()} items={others} />}
      <div className="mt-10 space-y-1 border-t border-border pt-5 text-xs leading-relaxed text-muted-foreground">
        <p>{info.priceNotice}</p>
      </div>
    </div>
  )
}

function MoreProducts({ items }: { items: Product[] }) {
  const { language } = useRegion()
  const text = copy[language]
  const drag = useRef<{ pointerId: number; x: number; scrollLeft: number } | null>(null)
  const dragged = useRef(false)
  const [dragging, setDragging] = useState(false)

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointerId !== event.pointerId) return
    drag.current = null
    setDragging(false)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  return (
    <section aria-label={text.more} className="mt-14 border-t border-border pt-8 sm:mt-20">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="heading-gradient font-display text-2xl font-bold tracking-tight sm:text-3xl">{text.more}</h2>
      </div>
      {/* Keep wheel/trackpad gestures native inside this nested scroller. */}
      <div role="group" aria-label={text.more} tabIndex={0} data-lenis-prevent-wheel
        className={`grid auto-cols-[65%] grid-flow-col gap-4 overflow-x-auto overscroll-x-contain py-2 select-none focus-visible:outline-2 focus-visible:outline-primary sm:auto-cols-[36%] lg:auto-cols-[27%] [&_a]:cursor-inherit ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        onDragStart={event => event.preventDefault()}
        onPointerDown={event => {
          dragged.current = false
          // Touch and trackpad scrolling keep native momentum and vertical page scrolling.
          if (event.pointerType !== 'mouse' || event.button !== 0) return
          drag.current = { pointerId: event.pointerId, x: event.clientX, scrollLeft: event.currentTarget.scrollLeft }
        }}
        onPointerMove={event => {
          const start = drag.current
          if (!start || start.pointerId !== event.pointerId) return
          const distance = event.clientX - start.x
          if (!dragged.current && Math.abs(distance) < 6) return
          if (!dragged.current) {
            dragged.current = true
            event.currentTarget.setPointerCapture(event.pointerId)
            setDragging(true)
          }
          event.preventDefault()
          event.currentTarget.scrollLeft = start.scrollLeft - distance
        }}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        onPointerLeave={event => { if (!dragged.current) endDrag(event) }}
        onClickCapture={event => {
          if (dragged.current && event.detail !== 0) {
            event.preventDefault()
            event.stopPropagation()
          }
        }}>
        {items.map(product => (
          <div key={product.slug}>
            <ProductCard product={product} />
          </div>
        ))}
      </div>
    </section>
  )
}
