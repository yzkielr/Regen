import { articlePath, coverImage, safeUrl, wordCount, type ArticleCard, type Article } from '@/lib/articles'
import { regionPath } from '@/lib/regions'
import { SITE_NAME, SITE_URL } from '@/lib/site-seo'
import { EDITOR_NAME, EDITOR_PATH, isRegenEditor } from '@/lib/editorial-profile'
import { buildConsultationWhatsAppUrl } from '@/lib/support-copy'
import { ArrowUpRight, MessageCircle } from 'lucide-react'
import { ArticleCover, type CoverDevice } from './article-cover'
import { ArticleAvatar } from './article-avatar'

const indonesianHome = regionPath('id')
const siteDomain = new URL(SITE_URL).hostname.replace(/^www\./, '')

function isIndonesianHomeAddress(value: string) {
  const address = value.trim().replace(/\/$/, '')
  if (address === indonesianHome) return true
  const [host, ...path] = address.replace(/^https?:\/\//i, '').split('/')
  return host.toLowerCase().replace(/^www\./, '') === siteDomain && `/${path.join('/')}` === indonesianHome
}

const labels = {
  id: {
    read: 'menit baca',
    back: 'Kembali ke artikel',
    heading: 'Ada yang ingin kamu tanyakan?',
    invite: 'Hubungi tim Regen untuk informasi katalog, kemasan, dan dokumen produk.',
    chat: 'Hubungi Regen via WhatsApp',
    related: 'Rekomendasi artikel',
    catalog: 'Produk terkait di katalog Regen',
    tags: 'Topik',
    draft: 'Belum terbit',
  },
  ms: {
    read: 'minit bacaan',
    back: 'Kembali ke artikel',
    heading: 'Ada soalan untuk Regen?',
    invite: 'Hubungi pasukan Regen untuk maklumat katalog, pembungkusan dan dokumen produk.',
    chat: 'Hubungi Regen melalui WhatsApp',
    related: 'Baca juga',
    catalog: 'Produk berkaitan dalam katalog Regen',
    tags: 'Topik',
    draft: 'Belum diterbitkan',
  },
  en: {
    read: 'min read',
    back: 'Back to articles',
    heading: 'Have a question for Regen?',
    invite: 'Talk with our team about the catalogue, packaging, or product documentation.',
    chat: 'Contact Regen on WhatsApp',
    related: 'Read next',
    catalog: 'Related products in the Regen catalog',
    tags: 'Topics',
    draft: 'Unpublished',
  },
}

export function ArticleBody({
  article,
  device,
  datePublished,
  related = [],
  catalogLinks = [],
}: {
  article: Article
  device?: CoverDevice
  datePublished?: string
  related?: ArticleCard[]
  catalogLinks?: { href: string; label: string; introduction?: string }[]
}) {
  const c = labels[article.language]
  const linkedPaths = new Set(article.blocks.flatMap((block) => {
    if (block.type !== 'link' || !safeUrl(block.url)) return []
    const url = new URL(block.url)
    return url.hostname.replace(/^www\./, '') === siteDomain ? [url.pathname.replace(/\/$/, '')] : []
  }))
  const remainingLinks = catalogLinks.filter((link) => !linkedPaths.has(link.href))
  const tags = Array.from(
    new Set(
      (article.tags ?? '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  )
  const externalPreview = device ? { target: '_blank', rel: 'noopener noreferrer' } : {}
  const credit = (url?: string) =>
    url && safeUrl(url) ? (
      <figcaption>
        <a href={url} target="_blank" rel="noopener noreferrer">
          {{ en: 'Image source', ms: 'Sumber gambar', id: 'Sumber gambar' }[article.language]} ·{' '}
          {new URL(url).hostname}
        </a>
      </figcaption>
    ) : null
  return (
    <article lang={article.language} className="regen-article">
      <a className="article-back" href={articlePath(article.language)} {...externalPreview}>
        ← {c.back}
      </a>
      <header className="article-intro">
        <div className="article-heading">
          <div className="article-meta">
            {article.category && <span>{article.category}</span>}
            {Math.max(1, Math.ceil(wordCount(article) / 200))} {c.read}
          </div>
          <h1>{article.title}</h1>
          {article.summary && <p className="article-summary">{article.summary}</p>}
        </div>
        <div className="article-byline">
          <ArticleAvatar name={article.author} url={article.authorAvatar} />
          <strong>
            {isRegenEditor(article.author)
              ? <a href={EDITOR_PATH} rel="author" className="underline underline-offset-4" {...externalPreview}>{EDITOR_NAME}</a>
              : article.author}
          </strong>
          {datePublished ? (
            <time dateTime={datePublished}>
              {new Intl.DateTimeFormat(article.language, { dateStyle: 'long', timeZone: 'UTC' }).format(
                new Date(datePublished),
              )}
            </time>
          ) : (
            <small>{c.draft}</small>
          )}
        </div>
      </header>
      <div className="article-columns">
        <div className="article-prose">
          {coverImage(article) && (
            <figure>
              <ArticleCover article={article} device={device} />
              {credit(article.coverSource)}
            </figure>
          )}
          {article.blocks.map((block, index) => {
            switch (block.type) {
              case 'heading':
                return <h2 key={index}>{block.text}</h2>
              case 'list':
                return (
                  <ul key={index}>
                    {block.text
                      .split('\n')
                      .filter(Boolean)
                      .map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                  </ul>
                )
              case 'image':
                return (
                  safeUrl(block.url) && (
                    <figure key={index}>
                      <img src={block.url} alt={block.text} loading="lazy" />
                      {credit(block.source)}
                    </figure>
                  )
                )
              case 'paragraph':
              case 'link': {
                const isLink = block.type === 'link'
                if (isLink && !safeUrl(block.url)) return null
                const showBrandName =
                  article.language === 'id' &&
                  isIndonesianHomeAddress(block.text) &&
                  (!isLink || isIndonesianHomeAddress(block.url))
                if (showBrandName) {
                  return (
                    <p key={index}>
                      <a href={indonesianHome}>{SITE_NAME}</a>
                    </p>
                  )
                }
                return <p key={index}>{isLink ? <a href={block.url}>{block.text}</a> : block.text}</p>
              }
              case 'table': {
                const [headers, ...rows] = block.text
                  .split('\n')
                  .filter(Boolean)
                  .map((row) => row.split('|'))
                return (
                  headers && (
                    <div key={index} className="article-table">
                      <table>
                        <thead>
                          <tr>
                            {headers.map((cell, i) => (
                              <th key={i}>{cell}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((row, i) => (
                            <tr key={i}>
                              {row.map((cell, j) => (
                                <td key={j}>{cell}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )
                )
              }
              default:
                return <p key={index}>{block.text}</p>
            }
          })}
          {remainingLinks.length > 0 && (
            <nav aria-label={c.catalog} className="mt-6 border-t border-border pt-4">
              <strong>{c.catalog}</strong>
              <ul>
                {remainingLinks.map((link) => (
                  <li key={link.href}>{link.introduction}<a href={link.href}>{link.label}</a>{link.introduction && '.'}</li>
                ))}
              </ul>
            </nav>
          )}
          {tags.length > 0 && (
            <div className="article-tags">
              <span>{c.tags}</span>
              {tags.map((tag) => (
                <span key={tag}>#{tag}</span>
              ))}
            </div>
          )}
        </div>
        <aside className="article-contact">
          <MessageCircle size={22} aria-hidden="true" />
          <h2>{c.heading}</h2>
          <p>{c.invite}</p>
          <a
            href={buildConsultationWhatsAppUrl({ language: article.language })}
            target="_blank"
            rel="noopener noreferrer"
          >
            {c.chat}
            <ArrowUpRight size={17} aria-hidden="true" />
          </a>
        </aside>
      </div>
      {related.length > 0 && (
        <section className="article-related">
          <h2>{c.related}</h2>
          <div>
            {related.map((card) => (
              <a key={card.id} href={articlePath(card.language, card.slug)} {...externalPreview}>
                <ArticleCover article={card} />
                <small>{card.category}</small>
                <strong>{card.title}</strong>
              </a>
            ))}
          </div>
        </section>
      )}
    </article>
  )
}
