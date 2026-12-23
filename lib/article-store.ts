import 'server-only'
import { Pool } from 'pg'
import { catalogFamilyName, getProduct, products, type Product } from './products'
import { catalogProductLabel } from './product-copy'
import {
  defaultSettings,
  type Article,
  type ArticleCard,
  type ArticleLanguage,
  type ArticleRecord,
  type ArticleSettings,
  type ArticleStatus,
  type Publication,
} from './articles'
const connectionString = () => process.env.REGEN_ARTICLES_DATABASE_URL || process.env.WORKFLOW_POSTGRES_URL
let pool: Pool | undefined
function db() {
  if (!connectionString()) throw new Error('Database artikel belum dikonfigurasi.')
  return (pool ??= new Pool({ connectionString: connectionString(), max: 4, connectionTimeoutMillis: 5000 }))
}
let ready: Promise<unknown> | undefined
async function initialize() {
  // Serialize schema creation across app workers on the first admin request.
  ready ??= (async () => {
    const client = await db().connect()
    try {
      await client.query('BEGIN')
      await client.query('SELECT pg_advisory_xact_lock(43288274)')
      await client.query(`CREATE TABLE IF NOT EXISTS regen_articles (
        id uuid PRIMARY KEY, topic uuid NOT NULL, language text NOT NULL,
        draft jsonb NOT NULL, publication jsonb, status text NOT NULL,
        revision integer NOT NULL DEFAULT 1, UNIQUE(topic,language));
        CREATE UNIQUE INDEX IF NOT EXISTS regen_articles_slug ON regen_articles(language,(publication->>'slug')) WHERE publication IS NOT NULL;
        CREATE TABLE IF NOT EXISTS regen_article_covers (file text PRIMARY KEY, image bytea NOT NULL);
        CREATE TABLE IF NOT EXISTS regen_article_paths (language text NOT NULL, slug text NOT NULL, id uuid NOT NULL REFERENCES regen_articles(id) ON DELETE CASCADE, PRIMARY KEY(language,slug,id), UNIQUE(language,slug));
        INSERT INTO regen_article_paths SELECT language,publication->>'slug',id FROM regen_articles WHERE publication IS NOT NULL ON CONFLICT DO NOTHING;
        CREATE TABLE IF NOT EXISTS regen_article_settings (id integer PRIMARY KEY, settings jsonb NOT NULL, revision integer NOT NULL)`)
      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  })().catch((error) => {
    ready = undefined
    throw error
  })
  await ready
}
const cardFields = `publication - 'blocks' - 'summary' - 'description' - 'seoTitle' - 'authorAvatar'`

// A CMS category covers single-product stories. These editorial selections also
// cover comparisons, historical links and the first three Reta verification guides.
const comparisonSlug = 'apa-bedanya-ozempic-wegovy-mounjaro-dan-retatrutide'
const featuredReadings = [
  { slug: 'mau-beli-reta-cek-dulu-nomor-batch-dan-hasil-uji-labnya', products: ['retatrutide'] },
  { slug: 'penjual-klaim-reta-asli-10-mg-bagaimana-kalau-isinya-cuma-6-mg', products: ['retatrutide'] },
  { slug: 'penjual-bilang-jual-reta-asli-begini-cara-cek-klaimnya', products: ['retatrutide'] },
  { slug: 'semaglutide-vs-retatrutide-apa-perbedaannya-untuk-weight-loss', products: ['semaglutide', 'retatrutide'] },
  { slug: comparisonSlug, products: ['retatrutide', 'semaglutide', 'tirzepatide'] },
  { slug: 'lemak-perut-vs-lemak-bawah-kulit-apa-bedanya-dan-bagaimana-peran-tesamorelin', products: ['tesamorelin'] },
  { slug: 'retatrutide-cagrilintide-riset-kombinasi-penurunan-berat-badan-terkini-2026', products: ['cagrilintide', 'retatrutide'] },
  { slug: 'perbedaan-retatrutide-dan-cagrilintide', products: ['cagrilintide'] },
  { slug: 'bpc-157-untuk-pemulihan-lutut-apa-manfaat-yang-sedang-diteliti', products: ['bpc-157'] },
  { slug: 'semax-vs-selank-apa-perbedaannya-untuk-fokus-stres-dan-fungsi-otak', products: ['selank', 'semax'] },
  { slug: 'cjc-1295-no-dac-ipamorelin-apa-kata-riset-tentang-otot', products: ['cjc-1295-ipamorelin'] },
]

export async function publishedCatalogReadings(language: ArticleLanguage, filter: { product: Product } | { articleId: string }) {
  if (!connectionString()) return []
  const items = 'product' in filter ? [filter.product] : products
  const refs = featuredReadings.flatMap((guide) => guide.products
    .filter((slug) => items.some((item) => item.slug === slug))
    .map((product) => ({ product, slug: guide.slug })))
  try {
    // Resolve editorial links through reserved slugs and the shared translation topic.
    // Match only published records in the reader's language, in either direction.
    const { rows } = await db().query<{ product: string; slug: string; title: string; original: string | null }>(
      `WITH featured AS (
         SELECT DISTINCT ON (r.product, src.topic) r.product, src.topic, r.slug AS original, r.priority
         FROM unnest($3::text[], $4::text[]) WITH ORDINALITY r(product, slug, priority)
         LEFT JOIN regen_article_paths p ON p.language='id' AND p.slug=r.slug
         JOIN regen_articles src ON src.language='id' AND src.publication IS NOT NULL
           AND (src.id=p.id OR src.publication->>'slug'=r.slug)
         ORDER BY r.product, src.topic, r.priority
       )
       SELECT item.slug AS product, a.publication->>'slug' AS slug, a.publication->>'title' AS title, f.original
       FROM unnest($5::text[], $6::text[]) item(slug, category)
       JOIN regen_articles a ON a.language=$1 AND a.publication IS NOT NULL AND ($2::uuid IS NULL OR a.id=$2)
       LEFT JOIN featured f ON f.topic=a.topic AND f.product=item.slug
       WHERE f.priority IS NOT NULL OR lower(trim(a.publication->>'category')) IN (item.category, item.slug)
       ORDER BY f.priority NULLS LAST, a.publication->>'datePublished' DESC, a.id, item.slug`,
      [language, 'articleId' in filter ? filter.articleId : null, refs.map((r) => r.product), refs.map((r) => r.slug),
        items.map((p) => p.slug), items.map((p) => p.slug === 'klow80' ? 'klow' : catalogFamilyName(p).toLowerCase())],
    )
    return rows.map((row) => {
      const indonesiaReta = language === 'id' && row.product === 'retatrutide'
      const brandedIntro = indonesiaReta && row.original === comparisonSlug
      const label = brandedIntro ? 'Regen Reta' : indonesiaReta ? 'Katalog Regen Reta (Retatrutide)' : catalogProductLabel(getProduct(row.product)!, language)
      return {
        ...row, label,
        introduction: brandedIntro ? 'Dalam katalog peptida riset Regen Longevity Lab untuk Indonesia, retatrutide tercantum dengan nama ' : undefined,
      }
    })
  } catch (error) {
    // The catalog can still be served while the article database is unavailable.
    const code = (error as { code?: string }).code
    if (code !== '42P01') console.error('Could not load catalog reading links', code)
    return []
  }
}

export async function relatedPublications(article: Publication): Promise<ArticleCard[]> {
  const { rows } = await db().query<{ card: ArticleCard }>(
    `
    SELECT ${cardFields} AS card FROM regen_articles
    WHERE publication IS NOT NULL AND language=$1 AND id<>$2
    ORDER BY (publication->>'category'=$3) DESC, publication->>'datePublished' DESC, id
    LIMIT 4`,
    [article.language, article.id, article.category],
  )
  return rows.map((row) => row.card)
}

export async function publishedByAuthor(language: string, name: string) {
  if (!connectionString()) return []
  try {
    const { rows } = await db().query<{ slug: string; title: string }>(
      `SELECT publication->>'slug' AS slug, publication->>'title' AS title FROM regen_articles
       WHERE language=$1 AND publication IS NOT NULL AND lower(trim(publication->>'author'))=lower($2)
       ORDER BY publication->>'datePublished' DESC, id`,
      [language, name],
    )
    return rows
  } catch (error) {
    if ((error as { code?: string }).code === '42P01') return []
    throw error
  }
}
export async function workspace() {
  await initialize()
  const records = await db().query<ArticleRecord>(
    `SELECT ${cardFields} AS "publishedCard",draft,revision,status,publication->>'slug' AS "publishedSlug",publication IS NOT NULL AS published FROM regen_articles ORDER BY lower(draft->>'title')`,
  )
  return { records: records.rows, ...(await readSettings()) }
}
export async function readSettings() {
  await initialize()
  const { rows } = await db().query('SELECT settings,revision FROM regen_article_settings WHERE id=1')
  return {
    settings: (rows[0]?.settings ?? defaultSettings) as ArticleSettings,
    settingsRevision: Number(rows[0]?.revision ?? 0),
  }
}
export async function saveSettings(settings: ArticleSettings, revision: number) {
  await initialize()
  const result =
    revision === 0
      ? await db().query(
          'INSERT INTO regen_article_settings VALUES (1,$1,1) ON CONFLICT DO NOTHING RETURNING revision',
          [settings],
        )
      : await db().query(
          'UPDATE regen_article_settings SET settings=$1,revision=revision+1 WHERE id=1 AND revision=$2 RETURNING revision',
          [settings, revision],
        )
  return result.rows[0]?.revision
}
export async function saveDraft(a: Article, revision: number, status: ArticleStatus) {
  await initialize()
  const publish = status === 'published'
  const now = new Date().toISOString()
  const pub = publish ? { ...a, datePublished: now, dateModified: now } : null
  const mutation =
    revision === 0
      ? 'INSERT INTO regen_articles(id,topic,language,draft,publication,status) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING'
      : `UPDATE regen_articles SET draft=$1,status=$2,revision=revision+1,language=$3,
       publication=CASE WHEN $4::jsonb IS NULL THEN publication ELSE $4::jsonb || jsonb_build_object('datePublished',COALESCE(publication->>'datePublished',$4::jsonb->>'datePublished')) END
       WHERE id=$5 AND revision=$6 AND topic=$7 AND (publication IS NULL OR language=$3)`
  const values =
    revision === 0
      ? [a.id, a.topic, a.language, a, pub, status]
      : [a, status, a.language, pub, a.id, revision, a.topic]
  const result = await db().query(
    `WITH changed AS (${mutation} RETURNING revision,id,language,status,publication),
    reserved AS (INSERT INTO regen_article_paths(language,slug,id)
      SELECT language,publication->>'slug',id FROM changed WHERE status='published'
      ON CONFLICT(language,slug,id) DO NOTHING)
    SELECT revision FROM changed`,
    values,
  )
  return result.rows[0]?.revision
}
export async function publishedArticles(
  language?: string,
  slug?: string,
  topic?: string,
): Promise<Publication[]> {
  if (!connectionString()) return []
  try {
    const { rows } = await db().query(
      `SELECT publication FROM regen_articles WHERE publication IS NOT NULL
      AND ($1::text IS NULL OR language=$1) AND ($2::text IS NULL OR publication->>'slug'=$2)
      AND ($3::uuid IS NULL OR topic=$3::uuid) ORDER BY publication->>'datePublished' DESC`,
      [language ?? null, slug ?? null, topic ?? null],
    )
    return rows.map((row) => row.publication)
  } catch (error) {
    if ((error as { code?: string }).code === '42P01') return []
    throw error
  }
}

export async function redirectedSlug(language: string, slug: string): Promise<string | undefined> {
  if (!connectionString()) return
  try {
    const result = await db().query(
      `SELECT a.publication->>'slug' AS slug FROM regen_article_paths p JOIN regen_articles a USING(id)
      WHERE p.language=$1 AND p.slug=$2 AND a.publication IS NOT NULL`,
      [language, slug],
    )
    return result.rows[0]?.slug
  } catch (error) {
    if ((error as { code?: string }).code !== '42P01') throw error
  }
}

export async function storeCover(file: string, image: Buffer) {
  await initialize()
  await db().query('INSERT INTO regen_article_covers(file,image) VALUES ($1,$2) ON CONFLICT DO NOTHING', [
    file,
    image,
  ])
}

export async function readCover(file: string, publishedOnly: boolean) {
  if (!/^[a-f0-9]{64}\.webp$/.test(file) || !connectionString()) return
  const query = publishedOnly
    ? `SELECT image FROM regen_article_covers WHERE file=$1 AND EXISTS
        (SELECT 1 FROM regen_articles WHERE $2 IN (publication->>'cover', publication->>'coverTablet', publication->>'coverMobile'))`
    : 'SELECT image FROM regen_article_covers WHERE file=$1'
  try {
    const { rows } = await db().query<{ image: Buffer }>(
      query,
      publishedOnly ? [file, '/article-covers/' + file] : [file],
    )
    return rows[0]?.image
  } catch (error) {
    if ((error as { code?: string }).code !== '42P01') throw error
  }
}
