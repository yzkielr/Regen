'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import {
  motion,
  useAnimationFrame,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import { ProductImage as Image } from '@/components/product-image'
import Link from 'next/link'
import { catalogProducts } from '@/lib/products'
import { useRegion } from '@/components/region-provider'
import { catalogCopy, getProductCopy } from '@/lib/product-copy'
import { getCatalogPriceVariant, getRegionalPriceAmount, getRegionalPriceLabel } from '@/lib/region-pricing'

interface WheelProduct {
  id: string
  name: string
  category: string
  price: string
  image: string
  tagline: string
  variantLabel: string
  showStartingPrice: boolean
  href: string
}

interface StageMetrics {
  width: number
  height: number
  baseWidth: number
  baseHeight: number
  pixelRatio: number
  pageLeft: number
  pageTop: number
}

// PENGATURAN: ubah angka di sini untuk menyesuaikan gerakan.
const AUTO_PAUSE_MS = 2500 // Jeda 2,5 detik setelah foto berhenti di tengah.
const AUTO_TRANSITION_MS = 900 // Perpindahan halus selama 0,9 detik.
const MAX_RADIUS = 350 // Jarak produk dari pusat orbit pada desktop.
const PERSPECTIVE = 1400 // Proyeksi orbit dihitung tanpa memperbesar lapisan teks.
const FLOAT_HEIGHT = 5 // Rentang atas-bawah kecil: 5px.
const FLOAT_DRIFT = 3 // Rentang kanan-kiri kecil: 3px.
const FLOAT_Y_DURATION = 16000 // Siklus atas-bawah yang santai: 16 detik.
const FLOAT_X_DURATION = 20000 // Siklus kanan-kiri: 20 detik.
const WHEEL_SENSITIVITY = 0.2
const DRAG_SENSITIVITY = 0.45
// Jumlah dan urutan selalu mengikuti katalog; tidak ada daftar produk manual.
const PRODUCT_COUNT = Math.max(catalogProducts.length, 1)
const STEP = 360 / PRODUCT_COUNT
const DEG = Math.PI / 180
const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))
const wrapIndex = (index: number) =>
  ((index % PRODUCT_COUNT) + PRODUCT_COUNT) % PRODUCT_COUNT

// Hook ditempatkan di komponen anak, bukan di dalam map().
function OrbitProduct({
  product,
  index,
  rotation,
  radius,
  metrics,
  clock,
  floating,
  active,
}: {
  product: WheelProduct
  index: number
  rotation: MotionValue<number>
  radius: MotionValue<number>
  metrics: MotionValue<StageMetrics>
  clock: MotionValue<number>
  floating: boolean
  active: boolean
}) {
  const angle = useTransform(rotation, (value) => (value + index * STEP) * DEG)
  const depth = useTransform(angle, (value) => (Math.cos(value) + 1) / 2)
  // Rasio asli dipakai untuk menghitung kotak gambar, termasuk foto nonsquare.
  const imageAspect = useMotionValue(1)

  const projection = useTransform(() => {
    const theta = angle.get()
    const d = depth.get()
    const r = radius.get()
    const z = Math.cos(theta) * r
    const perspective = PERSPECTIVE / (PERSPECTIVE - z)
    const m = metrics.get()
    const snapPixel = (value: number) => Math.round(value * m.pixelRatio) / m.pixelRatio
    const size = (0.8 + d * 0.2) * perspective
    const width = snapPixel(m.baseWidth * size)
    const frameHeight = snapPixel(m.baseHeight * size)
    const aspect = imageAspect.get()
    const photoWidth = snapPixel(Math.min(width, frameHeight * aspect))
    const photoHeight = snapPixel(photoWidth / aspect)
    const x = m.width / 2 + Math.sin(theta) * r * perspective - width / 2
    const y = m.height / 2 + (d - 1) * 66 * perspective - (frameHeight + 80) / 2
    return {
      left: snapPixel(m.pageLeft + x) - m.pageLeft,
      top: snapPixel(m.pageTop + y) - m.pageTop,
      width,
      frameHeight,
      photoWidth,
      photoHeight,
      photoLeft: snapPixel((width - photoWidth) / 2),
      photoTop: snapPixel((frameHeight - photoHeight) / 2),
    }
  })
  // Layout dan ukuran foto mengikuti piksel layar. Floating berada pada lapisan
  // terpisah yang hanya bergeser; teks tidak ikut digeser atau diperbesar.
  const left = useTransform(projection, (p) => p.left)
  const top = useTransform(projection, (p) => p.top)
  const width = useTransform(projection, (p) => p.width)
  const frameHeight = useTransform(projection, (p) => p.frameHeight)
  const photoWidth = useTransform(projection, (p) => p.photoWidth)
  const photoHeight = useTransform(projection, (p) => p.photoHeight)
  const photoLeft = useTransform(projection, (p) => p.photoLeft)
  const photoTop = useTransform(projection, (p) => p.photoTop)
  const floatingTransform = useTransform(clock, (time) => {
    const phaseX = index * 0.73
    const phaseY = index * 0.91
    // Dua gelombang dengan periode berbeda membuat lintasan melengkung santai.
    // Pengurangan fase awal menjaga posisi awal tetap sama, tanpa lompatan.
    const x = (Math.sin(time / FLOAT_X_DURATION * Math.PI * 2 + phaseX) - Math.sin(phaseX)) * FLOAT_DRIFT / 2
    const y = (Math.cos(time / FLOAT_Y_DURATION * Math.PI * 2 + phaseY) - Math.cos(phaseY)) * FLOAT_HEIGHT / 2
    // Hanya translasi: tanpa rotasi, scale, filter, atau perubahan ukuran foto.
    // Nilai kontinu menjaga gerakan lambat tidak melompat dari piksel ke piksel.
    return `translate(${x}px, ${y}px)`
  })
  const zIndex = useTransform(depth, (d) => Math.round(d * 100) + 1)
  // Label belakang disembunyikan sepenuhnya agar tidak bertumpuk dengan
  // label depan. Untuk katalog besar, tampilkan hanya label produk aktif.
  // Semua foto produk tetap memiliki tautan detail masing-masing.
  const captionVisibility = useTransform(depth, (d) =>
    d >= 0.82 ? 'var(--caption-visibility)' : 'hidden',
  )

  return (
    <motion.div
      data-product-id={product.id}
      data-active={active}
      style={{ left, top, width, zIndex, transform: 'none', filter: 'none', opacity: 1 }}
      className="absolute select-none rounded-2xl border-0 bg-transparent p-0 text-center"
    >
      <Link
        href={product.href}
        aria-label={`Lihat harga dan detail ${product.name}`}
        draggable={false}
        onDragStart={(event) => event.preventDefault()}
        className="block cursor-pointer rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-[#F26A21] focus-visible:ring-offset-4"
      >
        {/* PNG/WebP transparan akan membuat produk melayang tanpa kotak latar. */}
        <motion.div
          style={{ height: frameHeight }}
          className="pointer-events-none relative w-full"
        >
          <motion.div
            style={{ left: photoLeft, top: photoTop, width: photoWidth, height: photoHeight }}
            className="absolute"
          >
            <motion.div
              style={{ transform: floatingTransform, willChange: floating ? 'transform' : 'auto' }}
              className="absolute inset-0"
            >
              <Image
                src={product.image}
                alt={product.name}
                fill
                unoptimized
                draggable={false}
                sizes="(max-width: 639px) 210px, (max-width: 1023px) 280px, 310px"
                priority={index === 0}
                onLoad={(event) => {
                  const image = event.currentTarget
                  if (image.naturalWidth > 0 && image.naturalHeight > 0) {
                    imageAspect.set(image.naturalWidth / image.naturalHeight)
                  }
                }}
                style={{ transform: 'none', filter: 'none', opacity: 1, imageRendering: 'auto' }}
                className="block"
              />
            </motion.div>
          </motion.div>
        </motion.div>
        <motion.div
          style={{ visibility: captionVisibility }}
          className={`pointer-events-none mt-4 px-1 ${active
            ? '[--caption-visibility:visible]'
            : PRODUCT_COUNT > 8
              ? '[--caption-visibility:hidden]'
              : '[--caption-visibility:hidden] sm:[--caption-visibility:visible]'}`}
        >
          <h3 className="min-h-[40px] text-sm font-semibold leading-5 text-[#003F35] sm:text-base">
            {product.name}
          </h3>
          <p className="mt-1 text-xs font-medium text-[#003F35] sm:text-sm">
            {product.price}
          </p>
        </motion.div>
      </Link>
    </motion.div>
  )
}

export function Product3DCarousel() {
  const { region, language, href } = useRegion()
  const copy = catalogCopy[language]
  const wheelProducts: WheelProduct[] = catalogProducts.map((product) => {
    const localized = getProductCopy(product, language)
    const catalogVariant = getCatalogPriceVariant(region.id, product.slug)
    return {
      id: product.slug,
      name: product.name,
      image: product.image || '/placeholder.svg',
      category: localized.category,
      tagline: localized.tagline,
      price: getRegionalPriceLabel(region, product.slug, catalogVariant),
      variantLabel: copy.variants[catalogVariant].label.toLowerCase(),
      showStartingPrice: getRegionalPriceAmount(region.id, product.slug, catalogVariant) !== null,
      href: href(`/product/${product.slug}`),
    }
  })
  const hostRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const hintId = useId()
  const rotation = useMotionValue(0)
  const radius = useMotionValue(130)
  const metrics = useMotionValue<StageMetrics>({
    width: 320, height: 410, baseWidth: 156, baseHeight: 190,
    pixelRatio: 1, pageLeft: 0, pageTop: 0,
  })
  const clock = useMotionValue(0)
  const [isHydrated, setIsHydrated] = useState(false)
  const prefersReducedMotion = useReducedMotion()
  // Render pertama harus sama di server dan browser, termasuk preferensi gerakan.
  const reducedMotion = isHydrated && prefersReducedMotion
  const target = useRef(0)
  const activeRef = useRef(0)
  const inView = useRef(false)
  const idleElapsed = useRef(0)
  const autoTransition = useRef<{
    from: number
    to: number
    elapsed: number
  } | null>(null)
  const wheelTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const suppressClick = useRef(false)
  const drag = useRef<{
    id: number
    startX: number
    startY: number
    startAngle: number
    moved: boolean
  } | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    // Orbit interaktif baru dirender sesudah React selesai melakukan hydration.
    setIsHydrated(true)
  }, [])

  const clearWheelTimer = useCallback(() => {
    if (wheelTimer.current !== null) clearTimeout(wheelTimer.current)
    wheelTimer.current = null
  }, [])

  const resetIdle = useCallback(() => {
    idleElapsed.current = 0
  }, [])

  const moveTo = useCallback((angle: number) => {
    autoTransition.current = null
    target.current = angle
    idleElapsed.current = 0
    if (reducedMotion) rotation.set(angle)
  }, [reducedMotion, rotation])

  const snap = useCallback(() => {
    moveTo(Math.round(target.current / STEP) * STEP)
  }, [moveTo])

  const stepBy = useCallback((direction: number) => {
    clearWheelTimer()
    moveTo((Math.round(target.current / STEP) - direction) * STEP)
  }, [clearWheelTimer, moveTo])

  const selectProduct = useCallback((index: number) => {
    clearWheelTimer()
    const destination = -index * STEP
    // Pilih putaran terdekat. Transisi produk terakhir -> pertama tetap mulus.
    const turns = Math.round((rotation.get() - destination) / 360)
    moveTo(destination + turns * 360)
  }, [clearWheelTimer, moveTo, rotation])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const fitViewport = () => {
      // Pakai lebar layar tanpa scrollbar, termasuk jika komponen berada
      // di dalam container max-width atau parent dengan padding horizontal.
      host.style.setProperty('--carousel-viewport-width', `${document.documentElement.clientWidth}px`)
      host.style.setProperty('--carousel-viewport-offset', `${-host.getBoundingClientRect().left}px`)
    }
    fitViewport()
    const observer = new ResizeObserver(fitViewport)
    observer.observe(host)
    observer.observe(document.documentElement)
    window.addEventListener('resize', fitViewport)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', fitViewport)
    }
  }, [])

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    let resolutionQuery: MediaQueryList | null = null
    const resize = () => {
      const rect = stage.getBoundingClientRect()
      const desktop = window.matchMedia('(min-width: 1024px)').matches
      const tablet = window.matchMedia('(min-width: 640px)').matches
      const pixelRatio = window.devicePixelRatio || 1
      metrics.set({
        width: stage.clientWidth,
        height: stage.clientHeight,
        baseWidth: desktop ? 230 : tablet ? 210 : 156,
        baseHeight: desktop ? 260 : tablet ? 240 : 190,
        pixelRatio,
        pageLeft: rect.left + window.scrollX,
        pageTop: rect.top + window.scrollY,
      })
      radius.set(clamp(stage.clientWidth * 0.3, 90, MAX_RADIUS))
      // Browser zoom / pindah monitor dapat mengubah kerapatan piksel.
      const query = `(resolution: ${pixelRatio}dppx)`
      if (resolutionQuery?.media !== query) {
        resolutionQuery?.removeEventListener('change', resize)
        resolutionQuery = window.matchMedia(query)
        resolutionQuery.addEventListener('change', resize)
      }
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(stage)
    observer.observe(document.documentElement)
    window.addEventListener('resize', resize)
    const visibility = new IntersectionObserver(([entry]) => {
      inView.current = entry.isIntersecting
    }, { threshold: 0.1 })
    visibility.observe(stage)
    return () => {
      observer.disconnect()
      visibility.disconnect()
      window.removeEventListener('resize', resize)
      resolutionQuery?.removeEventListener('change', resize)
    }
  }, [metrics, radius])

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const handleWheel = (event: WheelEvent) => {
      // Biarkan pinch-to-zoom / Ctrl+wheel bekerja seperti biasa.
      if (event.ctrlKey || !event.cancelable || drag.current) return
      const raw = Math.abs(event.deltaX) > Math.abs(event.deltaY)
        ? event.deltaX : event.deltaY
      if (raw === 0) return
      event.preventDefault()
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.clientHeight : 1
      moveTo(target.current - clamp(raw * unit, -180, 180) * WHEEL_SENSITIVITY)
      clearWheelTimer()
      wheelTimer.current = setTimeout(() => {
        wheelTimer.current = null
        snap()
      }, 180)
    }
    // Listener native non-passive: hanya area orbit yang menangkap scroll.
    stage.addEventListener('wheel', handleWheel, { passive: false })
    return () => {
      stage.removeEventListener('wheel', handleWheel)
      clearWheelTimer()
    }
  }, [clearWheelTimer, moveTo, snap])

  useAnimationFrame((_, delta) => {
    if (!isHydrated || !inView.current || document.hidden) {
      idleElapsed.current = 0
      return
    }
    const dt = Math.min(delta, 50)
    const current = rotation.get()
    const transition = autoTransition.current
    const canAnimate = !paused && !reducedMotion && !drag.current
    const canAutoAdvance = canAnimate && wheelTimer.current === null && PRODUCT_COUNT > 1
    const isSwitching = transition !== null || current !== target.current

    // Saat switch, foto hanya mengikuti orbit. Bekukan waktu floating pada
    // posisi terakhir, termasuk selama klik, scroll, drag, dan snap ke produk.
    // Setelah sampai, lanjutkan fase yang sama tanpa kembali ke posisi awal.
    if (canAnimate && !isSwitching && wheelTimer.current === null) {
      clock.set(clock.get() + dt)
    }

    let next = current
    let arrived = false

    if (transition) {
      idleElapsed.current = 0
      if (reducedMotion) {
        next = transition.to
        autoTransition.current = null
        arrived = true
      } else if (!paused && !drag.current) {
        transition.elapsed = Math.min(transition.elapsed + dt, AUTO_TRANSITION_MS)
        const progress = transition.elapsed / AUTO_TRANSITION_MS
        // Kecepatan dan percepatan nol di kedua ujung: mulai dan berhenti lembut.
        const eased = progress ** 3 * (progress * (progress * 6 - 15) + 10)
        next = transition.from + (transition.to - transition.from) * eased
        if (progress === 1) {
          next = transition.to
          autoTransition.current = null
          arrived = true
        }
      }
    } else {
      const distance = target.current - current
      next = reducedMotion || Math.abs(distance) < 0.001
        ? target.current
        : current + distance * (1 - Math.exp(-dt / (drag.current ? 45 : 100)))
    }

    // MotionValue memperbarui posisi tanpa render ulang React setiap frame.
    if (next !== current) rotation.set(next)
    const nextIndex = wrapIndex(Math.round(-next / STEP))
    if (nextIndex !== activeRef.current) {
      activeRef.current = nextIndex
      setActiveIndex(nextIndex)
    }

    // Hitung 2,5 detik penuh setelah posisi benar-benar berhenti.
    // Setiap interaksi baru mengulang hitungan, tanpa menghentikan transisi mendadak.
    const settled = next === target.current
    if (!canAutoAdvance || autoTransition.current || !settled || arrived) {
      idleElapsed.current = 0
    } else {
      idleElapsed.current += dt
      if (idleElapsed.current >= AUTO_PAUSE_MS) {
        const destination = Math.round(next / STEP) * STEP - STEP
        target.current = destination
        autoTransition.current = { from: next, to: destination, elapsed: 0 }
        idleElapsed.current = 0
      }
    }
  })

  const startDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0 || drag.current) return
    clearWheelTimer()
    autoTransition.current = null
    idleElapsed.current = 0
    suppressClick.current = false
    target.current = rotation.get()
    drag.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startAngle: rotation.get(),
      moved: false,
    }
  }

  const moveDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current
    if (!state || state.id !== event.pointerId) return
    const dx = event.clientX - state.startX
    const dy = event.clientY - state.startY
    if (!state.moved) {
      if (Math.abs(dx) < 6 || Math.abs(dy) > Math.abs(dx)) return
      state.moved = true
      suppressClick.current = true
      event.currentTarget.setPointerCapture(event.pointerId)
      setDragging(true)
    }
    moveTo(state.startAngle + dx * DRAG_SENSITIVITY)
  }

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current
    if (!state || state.id !== event.pointerId) return
    drag.current = null
    setDragging(false)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    // Sentuhan singkat di tengah transisi juga mengembalikan foto ke pusat.
    snap()
  }

  const activeProduct = wheelProducts[activeIndex] ?? wheelProducts[0]
  if (!activeProduct) return null

  return (
    <div ref={hostRef} className="w-full min-w-0">
      <section
        role="region"
        aria-roledescription="carousel"
        aria-labelledby={titleId}
        onPointerEnter={resetIdle}
        onPointerLeave={resetIdle}
        onPointerMove={resetIdle}
        onPointerDown={resetIdle}
        onFocusCapture={resetIdle}
        onKeyDownCapture={resetIdle}
        onWheelCapture={resetIdle}
        style={{
          width: 'var(--carousel-viewport-width, 100%)',
          marginLeft: 'var(--carousel-viewport-offset, 0px)',
          maxWidth: 'none',
        }}
        className="relative isolate overflow-hidden bg-[#edf5ef] py-12 sm:py-16"
      >
        <div
          aria-hidden="true"
          style={{ background: 'radial-gradient(ellipse at 50% 42%, #dbece0 0%, #e7f2eb 52%, #edf5ef 100%)' }}
          className="pointer-events-none absolute inset-0"
        />

        <div className="relative mx-auto max-w-7xl px-4 text-center">
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F26A21]">
            Interactive Showcase
          </span>
          <h2 id={titleId} className="mt-2 font-display text-3xl font-bold text-[#003F35] sm:text-4xl">
            Katalog Riset Peptide Premium
          </h2>
          <p id={hintId} className="mt-3 text-sm text-[#003F35]/60">
            Scroll atau geser untuk memutar · Klik foto untuk melihat harga dan detail
          </p>
        </div>

        {/* Kedalaman diproyeksikan ke posisi dan ukuran; teks tidak ditransformasi 3D. */}
        <div
          ref={stageRef}
          role="group"
          aria-label="Orbit produk"
          aria-describedby={hintId}
          tabIndex={0}
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onLostPointerCapture={(event) => {
            // Sentuhan mula-mula ditangkap tautan produk, lalu dipindah ke stage.
            // Abaikan lost capture dari tautan agar swipe tidak berhenti di tengah.
            if (event.target === event.currentTarget) endDrag(event)
          }}
          onPointerLeave={(event) => {
            if (drag.current && !drag.current.moved) endDrag(event)
          }}
          onClickCapture={(event) => {
            if (suppressClick.current && event.detail !== 0) {
              event.preventDefault()
              event.stopPropagation()
              suppressClick.current = false
            }
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
              event.preventDefault()
              stepBy(event.key === 'ArrowRight' ? 1 : -1)
            }
          }}
          style={{
            touchAction: 'pan-y pinch-zoom',
            cursor: dragging ? 'grabbing' : 'grab',
          }}
          className="relative mx-auto mt-3 h-[410px] w-full max-w-6xl outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#003F35]/40 sm:h-[490px]"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-8 left-[10%] h-16 w-4/5 rounded-[50%] border border-[#003F35]/10 bg-[#003F35]/[0.025] sm:bottom-6 sm:h-24"
          />
          {isHydrated ? wheelProducts.map((product, index) => (
            <OrbitProduct
              key={product.id}
              product={product}
              index={index}
              rotation={rotation}
              radius={radius}
              metrics={metrics}
              clock={clock}
              floating={!paused && !reducedMotion && !dragging}
              active={activeIndex === index}
            />
          )) : (
            // Tampilan statis yang identik di server dan render pertama browser.
            // Tinggi stage tetap, jadi pergantian ke orbit tidak menggeser halaman.
            <div className="pointer-events-none absolute left-1/2 top-1/2 w-[156px] -translate-x-1/2 -translate-y-1/2 text-center sm:w-[210px] lg:w-[230px]">
              <div className="relative h-[190px] w-full sm:h-[240px] lg:h-[260px]">
                <Image
                  src={activeProduct.image}
                  alt={activeProduct.name}
                  fill
                  unoptimized
                  priority
                  sizes="(max-width: 639px) 210px, (max-width: 1023px) 280px, 310px"
                  className="object-contain"
                />
              </div>
              <h3 className="mt-4 min-h-[40px] text-sm font-semibold leading-5 text-[#003F35] sm:text-base">
                {activeProduct.name}
              </h3>
              <p className="mt-1 text-xs font-medium text-[#003F35] sm:text-sm">
                {activeProduct.price}
              </p>
            </div>
          )}
        </div>

        <div className="relative z-10 mx-auto flex max-w-3xl flex-col items-center gap-5 px-4 text-center">
          <div className="flex max-w-full items-center gap-2 sm:gap-5">
            <button type="button" onClick={() => stepBy(-1)} aria-label="Produk sebelumnya" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#003F35]/15 bg-white text-xl text-[#003F35] transition-colors hover:bg-[#003F35] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F26A21] sm:h-11 sm:w-11">
              ←
            </button>
            <div className="flex min-w-0 flex-wrap items-center justify-center" role="group" aria-label="Pilih produk">
              {wheelProducts.map((product, index) => (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => selectProduct(index)}
                  aria-label={`Pilih ${product.name}`}
                  aria-pressed={activeIndex === index}
                  className="flex h-11 w-6 shrink-0 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F26A21] sm:w-8"
                >
                  <span className={`h-2 rounded-full transition-all ${activeIndex === index ? 'w-6 bg-[#F26A21]' : 'w-2 bg-[#003F35]/25'}`} />
                </button>
              ))}
            </div>
            <button type="button" onClick={() => stepBy(1)} aria-label="Produk berikutnya" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#003F35]/15 bg-white text-xl text-[#003F35] transition-colors hover:bg-[#003F35] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F26A21] sm:h-11 sm:w-11">
              →
            </button>
          </div>

          <div className="w-full min-h-[172px] sm:min-h-[148px]" aria-live={paused || reducedMotion ? 'polite' : 'off'} aria-atomic="true">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#003F35]/60">
              {activeProduct.category}
            </p>
            <p className="mt-1 text-xl font-semibold text-[#003F35]">{activeProduct.name}</p>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#003F35]/65">
              {activeProduct.tagline}
            </p>
            <p className="mt-3 text-sm text-[#003F35]/70">
              {activeProduct.showStartingPrice && (
                <span className="mb-1 block text-xs">{copy.startingPrice}</span>
              )}
              <span className="font-semibold text-[#003F35]">{activeProduct.price}</span>
              {' / '}{activeProduct.variantLabel}
            </p>
          </div>

          <Link
            href={activeProduct.href}
            className="inline-flex min-h-11 max-w-full items-center justify-center rounded-full bg-[#003F35] px-7 py-3 text-center font-semibold leading-5 text-white transition-colors hover:bg-[#005447] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F26A21]"
          >
            {copy.viewProduct} {activeProduct.name} →
          </Link>

          {!reducedMotion && (
            <button
              type="button"
              onClick={() => {
                resetIdle()
                setPaused((value) => !value)
              }}
              aria-pressed={paused}
              className="min-h-11 rounded px-3 text-xs font-medium text-[#003F35]/65 underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F26A21]"
            >
              {paused ? 'Lanjutkan putaran otomatis' : 'Jeda putaran otomatis'}
            </button>
          )}
        </div>

      </section>
    </div>
  )
}
