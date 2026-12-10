import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { publishedByAuthor } from '@/lib/article-store'
import { articlePath } from '@/lib/articles'
import { EDITOR_BIO, EDITOR_NAME, EDITOR_PATH, editorPerson } from '@/lib/editorial-profile'
import { SITE_NAME, SITE_SHORT_NAME, SITE_URL } from '@/lib/site-seo'

export const dynamic = 'force-dynamic'
const title = `${EDITOR_NAME}, Redaktur ${SITE_NAME}`
const url = SITE_URL + EDITOR_PATH
export const metadata: Metadata = {
  title: { absolute: title },
  description: EDITOR_BIO,
  alternates: { canonical: EDITOR_PATH, languages: { 'id-ID': EDITOR_PATH } },
  openGraph: { type: 'profile', title, description: EDITOR_BIO, url, siteName: SITE_SHORT_NAME, locale: 'id_ID', firstName: 'Michael', lastName: 'Budiman' },
}

export default async function EditorialProfile({ params }: { params: Promise<{ region: string }> }) {
  if ((await params).region !== 'id') notFound()
  const articles = await publishedByAuthor('id', EDITOR_NAME)
  const profile = {
    '@context': 'https://schema.org', '@type': 'ProfilePage', '@id': url + '#webpage',
    url, name: title, inLanguage: 'id-ID', mainEntity: editorPerson,
    isPartOf: { '@id': SITE_URL + '/#website' },
  }
  return (
    <div lang="id" className="flex min-h-dvh flex-col bg-background">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(profile).replace(/</g, '\\u003c') }} />
      <SiteHeader forceSolid />
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 pb-20 pt-32 sm:px-8 sm:pt-40">
        <Link href="/id/about" className="text-sm text-primary underline underline-offset-4">Tentang Regen Longevity Lab</Link>
        <h1 className="mt-7 font-display text-4xl font-semibold tracking-tight text-primary sm:text-5xl">{EDITOR_NAME}</h1>
        <p className="mt-5 text-lg leading-relaxed text-foreground">{EDITOR_BIO}</p>
        <p className="mt-4 leading-relaxed text-muted-foreground">Dalam artikelnya, Michael membahas apa yang diukur peneliti, apakah penelitian dilakukan pada sel, hewan, atau manusia, serta batas kesimpulan yang dapat diambil pembaca.</p>
        {articles.length > 0 && (
          <section className="mt-12" aria-labelledby="editor-articles">
            <h2 id="editor-articles" className="font-display text-2xl font-semibold text-primary">Artikel Michael Budiman</h2>
            <ul className="mt-4 divide-y divide-border border-y border-border">
              {articles.map(({ slug, title: headline }) => (
                <li key={slug}><Link className="block py-3.5 leading-relaxed text-primary underline decoration-primary/25 underline-offset-4 hover:decoration-primary" href={articlePath('id', slug)}>{headline}</Link></li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <SiteFooter />
    </div>
  )
}
