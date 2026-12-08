'use client'

import { useLayoutEffect, useRef } from 'react'
import { useFormStatus } from 'react-dom'
import { Logo } from '@/components/logo'
import { regionPath, type Region } from '@/lib/regions'

const copy = {
  id: {
    title: 'Apakah Anda berusia 21 tahun atau lebih?',
    detail: 'Katalog Regen memuat bahan khusus untuk riset laboratorium. Konfirmasi usia Anda untuk melihat produk dan dokumen pengujiannya.',
    open: 'Buka katalog Regen (21+)',
    enter: 'Ya, saya berusia 21+', back: 'Kembali ke beranda', privacy: 'Kebijakan Privasi',
  },
  en: {
    title: 'Are you 21 or older?',
    detail: 'The Regen catalog features materials for laboratory research only. Please confirm your age to view the catalog.',
    open: 'Open the Regen catalog (21+)',
    enter: 'Yes, I am 21 or older', back: 'Return to homepage', privacy: 'Privacy policy',
  },
  ms: {
    title: 'Adakah anda berumur 21 tahun atau lebih?',
    detail: 'Katalog Regen memaparkan bahan untuk penyelidikan makmal sahaja. Sila sahkan umur anda untuk melihat katalog.',
    open: 'Buka katalog Regen (21+)',
    enter: 'Ya, saya berumur 21 tahun ke atas', back: 'Kembali ke laman utama', privacy: 'Dasar privasi',
  },
}

function ConfirmButton({ label }: { label: string }) {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} aria-busy={pending}
      className="min-h-12 w-full rounded-full bg-primary px-5 py-3 font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary disabled:opacity-60">
      {label}
    </button>
  )
}

export function CatalogAgeGate({ region, listing, confirmAge }: {
  region: Region
  listing: boolean
  confirmAge: () => Promise<void>
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const text = copy[region.language]
  const home = regionPath(region.id, '#beranda')

  function show() {
    const modal = dialog.current
    if (!modal || modal.open) return
    modal.showModal()
    title.current?.focus({ preventScroll: true })
  }

  useLayoutEffect(() => {
    const modal = dialog.current!
    function followHash() {
      if (window.location.hash === '#katalog') show()
    }
    // Next links and smooth scrolling can handle an anchor without a hashchange.
    function followLink(event: MouseEvent) {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href]')
      if (link && (!link.target || link.target === '_self') && link.origin === location.origin &&
        link.pathname === location.pathname && link.hash === '#katalog') show()
    }
    if (listing) {
      followHash()
      window.addEventListener('hashchange', followHash)
      document.addEventListener('click', followLink, true)
    } else show()
    return () => {
      window.removeEventListener('hashchange', followHash)
      document.removeEventListener('click', followLink, true)
      modal.close()
    }
  }, [listing, region.id])

  return (
    <>
      {listing && <div data-catalog-launcher data-nosnippet className="absolute inset-0 grid place-items-center bg-background/60">
        <button type="button" onClick={show} aria-haspopup="dialog"
          className="min-h-12 rounded-full bg-primary px-7 py-3 font-semibold text-primary-foreground shadow-sm hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
          {text.open}
        </button>
      </div>}
      <dialog ref={dialog} lang={region.language} aria-labelledby="catalog-age-title" aria-describedby="catalog-age-detail"
        onCancel={(event) => {
          event.preventDefault()
          dialog.current?.close()
          window.location.replace(home)
        }}
        data-lenis-prevent
        className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto overscroll-contain rounded-3xl border border-primary/10 bg-background p-0 text-foreground shadow-2xl backdrop:bg-primary/70 backdrop:backdrop-blur-sm">
        <div data-nosnippet className="border-t-4 border-accent px-6 py-7 sm:px-9 sm:py-9">
          <Logo />
          <h2 id="catalog-age-title" tabIndex={-1} ref={title}
            className="mt-6 text-balance font-display text-3xl font-semibold leading-tight tracking-tight text-primary outline-none">
            {text.title}
          </h2>
          <p id="catalog-age-detail" className="mt-3 text-pretty text-base leading-relaxed text-muted-foreground">{text.detail}</p>
          <form action={confirmAge} className="mt-6"><ConfirmButton label={text.enter} /></form>
          <a href={home} onClick={() => dialog.current?.close()}
            className="mt-2 flex min-h-12 items-center justify-center rounded-full border border-primary/25 px-5 py-3 font-medium text-primary hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            {text.back}
          </a>
          <a href={'/privacy-policy?region=' + region.id + '#cookie'}
            className="mt-4 inline-flex min-h-10 items-center rounded-sm text-sm text-muted-foreground underline underline-offset-4 hover:text-primary">
            {text.privacy}
          </a>
        </div>
      </dialog>
      <noscript>
        <style>{listing
          ? '[data-catalog-launcher], #catalog-content > :not(#katalog), #katalog > * { display: none; } #catalog-content { height: auto; } #katalog { padding: 0; }'
          : '#catalog-content { display: none; }'}</style>
        <section data-nosnippet lang={region.language} className="mx-auto my-24 max-w-md rounded-3xl border border-border bg-card p-6 text-primary">
          <h2 className="font-display text-2xl font-semibold">{text.title}</h2>
          <p className="my-4">{text.detail}</p>
          <form action={confirmAge}><ConfirmButton label={text.enter} /></form>
          <a href={home} className="mt-3 block text-center underline">{text.back}</a>
          <a href={'/privacy-policy?region=' + region.id + '#cookie'} className="mt-3 block text-center underline">{text.privacy}</a>
        </section>
      </noscript>
    </>
  )
}
