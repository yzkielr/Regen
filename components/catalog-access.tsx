import { cookies } from 'next/headers'
import type { ReactNode } from 'react'
import type { Region } from '@/lib/regions'
import { CatalogAgeGate } from './catalog-age-gate'

const ageCookie = 'regen-catalog-21'

async function confirmAge() {
  'use server'
  const jar = await cookies()
  jar.set(ageCookie, 'yes', {
    path: '/', httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production',
  })
}

export async function CatalogAccess({ region, listing = false, children }: {
  region: Region
  listing?: boolean
  children: ReactNode
}) {
  const confirmed = (await cookies()).get(ageCookie)?.value === 'yes'
  return (
    <div className="relative">
      <div id="catalog-content" inert={!confirmed} className={listing && !confirmed
        ? 'h-64 overflow-clip opacity-35 blur-[2px] [&>:not(#katalog)]:hidden'
        : undefined}>{children}</div>
      {!confirmed && <CatalogAgeGate region={region} listing={listing} confirmAge={confirmAge} />}
    </div>
  )
}
