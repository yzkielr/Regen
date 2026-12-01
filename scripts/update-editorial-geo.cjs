// Run against the article CMS with --check (rollback) or --apply (commit).
// Only published Indonesian articles are eligible. Existing draft text is edited
// independently when it still contains the same paragraph. No article changes status.
const { Client } = require('pg')

const editor = 'Michael Budiman'
const former = 'Regen Editorial'
// The excerpt identifies the existing paragraph. Titles describe the study population or model.
const references = {
  'glutathione-untuk-mencerahkan-kulit-bagaimana-cara-kerjanya': [
    ['Sebuah penelitian terkontrol yang melibatkan 60 peserta sehat', 'Uji acak glutation oral dan indeks melanin pada peserta sehat', '20524875'],
    ['sebuah penelitian multisenter di Indonesia yang melibatkan 83 peserta', 'Uji multisenter Indonesia tentang suplemen kombinasi glutation dan pigmentasi kulit', '34840651'],
  ],
  'semax-vs-selank-apa-perbedaannya-untuk-fokus-stres-dan-fungsi-otak': [
    ['BDNF (Brain-Derived Neurotrophic Factor) merupakan protein penting', 'Studi Semax dan ekspresi BDNF pada hipokampus tikus', '16996037'],
    ['Sebuah penelitian pada 2008 mengevaluasi 62 pasien', 'Studi klinis Selank pada pasien dengan gangguan kecemasan menyeluruh atau neurastenia', '18454096'],
    ['Sebuah studi pada 2020 mengevaluasi 52 peserta sehat', 'Studi pencitraan otak setelah pemberian Semax, Selank, atau plasebo pada relawan sehat', '32342318'],
  ],
  'klow-untuk-skin-recovery-benarkah-bisa-membantu-perbaikan-jaringan-kulit': [
    ['GHK-Cu merupakan kompleks peptide yang berikatan dengan ion tembaga', 'Studi komponen GHK-Cu dan sintesis kolagen pada kultur fibroblas', '3169264'],
    ['Penelitian laboratorium, termasuk pada sel kulit', 'Studi komponen KPV dan respons peradangan pada sel kulit di laboratorium', '40073467'],
  ],
  'lemak-perut-vs-lemak-bawah-kulit-apa-bedanya-dan-bagaimana-peran-tesamorelin': [
    ['Dalam penelitian selama 26 minggu pada orang dewasa dengan HIV', 'Uji acak tesamorelin dan perubahan lemak viseral pada orang dewasa dengan HIV', '18057338'],
  ],
  'benarkah-hgh-bisa-membantu-membentuk-otot-ini-penjelasan-ilmiahnya': [
    ['dalam sebuah penelitian pada atlet rekreasional', 'Uji acak hormon pertumbuhan, komposisi tubuh, dan kinerja fisik pada atlet rekreasional', '20439575'],
  ],
  'bpc-157-untuk-pemulihan-lutut-apa-manfaat-yang-sedang-diteliti': [
    ['Tendon dan ligamen memiliki struktur yang berbeda dari otot', 'Penelitian BPC-157 pada tendon Achilles tikus dan kultur sel tendon', '14554208'],
    ['Beberapa peserta melaporkan perbaikan gejala', 'Seri kasus retrospektif BPC-157 pada pasien dengan nyeri lutut', '34324435'],
  ],
  'ghk-cu-untuk-skin-aging-apa-manfaat-yang-sedang-diteliti': [
    ['Collagen merupakan salah satu komponen utama', 'Penelitian GHK-Cu dan pembentukan kolagen pada kultur fibroblas', '3169264'],
  ],
}

async function applyEditorialChanges(db) {
  const targets = Object.keys(references)
  await db.query('SELECT pg_advisory_xact_lock(43288274)')
  await db.query(`SELECT id FROM regen_articles WHERE language='id' AND publication IS NOT NULL
    AND (publication->>'author'=$1 OR publication->>'slug'=ANY($2)
      OR id IN (SELECT id FROM regen_article_paths WHERE language='id' AND slug=ANY($2))) ORDER BY id FOR UPDATE`, [former, targets])
  const renamed = await db.query(`UPDATE regen_articles SET
    publication=publication || jsonb_build_object('author',$2::text,'authorAvatar',''),
    draft=CASE WHEN draft->>'author'=$1 THEN draft || jsonb_build_object('author',$2::text,'authorAvatar','') ELSE draft END
    WHERE language='id' AND publication->>'author'=$1 RETURNING id`, [former, editor])
  const publishedChanges = new Set(renamed.rows.map(({ id }) => id))
  const changed = new Set(publishedChanges)

  const added = { publication: 0, draft: 0 }
  for (const [slug, sources] of Object.entries(references)) {
    const article = await db.query(`SELECT id FROM regen_articles WHERE language='id' AND publication IS NOT NULL
      AND (publication->>'slug'=$1 OR id IN (SELECT id FROM regen_article_paths WHERE language='id' AND slug=$1))`, [slug])
    if (article.rowCount !== 1) throw new Error('Expected one published article for ' + slug)
    const { id } = article.rows[0]
    for (const [excerpt, title, pmid] of sources) {
      const url = 'https://pubmed.ncbi.nlm.nih.gov/' + pmid + '/'
      for (const field of ['publication', 'draft']) {
        const matches = await db.query(`SELECT b.n::int AS n, ${field}->'blocks'->(b.n::int)->>'url' AS following
          FROM regen_articles, jsonb_array_elements(${field}->'blocks') WITH ORDINALITY AS b(block,n)
          WHERE id=$1 AND b.block->>'type'='paragraph' AND strpos(lower(b.block->>'text'),lower($2))>0`, [id, excerpt])
        if (matches.rowCount !== 1) {
          if (field === 'publication') throw new Error('Expected one source paragraph for ' + slug + ' / ' + pmid)
          continue
        }
        if (matches.rows[0].following === url) continue
        const block = { type: 'link', url, text: title + ' (PubMed)' }
        await db.query(`UPDATE regen_articles SET ${field}=jsonb_insert(${field}, ARRAY['blocks',$2], $3::jsonb, true) WHERE id=$1`,
          [id, String(matches.rows[0].n - 1), block])
        changed.add(id)
        if (field === 'publication') publishedChanges.add(id)
        added[field]++
      }
    }
  }
  if (changed.size) await db.query(`UPDATE regen_articles SET revision=revision+1,
    publication=CASE WHEN id=ANY($2::uuid[]) THEN jsonb_set(publication,'{dateModified}',to_jsonb($3::text))
    ELSE publication END WHERE id=ANY($1::uuid[])`, [[...changed], [...publishedChanges], new Date().toISOString()])

  const settings = await db.query("SELECT settings->'authors' AS authors FROM regen_article_settings WHERE id=1 FOR UPDATE")
  const profiles = settings.rows[0]?.authors || []
  const authors = profiles.filter(({ name }) => name !== former)
  if (!authors.some(({ name }) => name.trim().toLowerCase() === editor.toLowerCase())) {
    const index = profiles.findIndex(({ name }) => name === former)
    authors.splice(Math.max(index, 0), 0, { name: editor, avatar: '' })
  }
  if (JSON.stringify(profiles) !== JSON.stringify(authors)) {
    if (settings.rowCount) {
      await db.query(`UPDATE regen_article_settings SET settings=jsonb_set(settings,'{authors}',$1::jsonb),revision=revision+1 WHERE id=1`, [JSON.stringify(authors)])
    } else {
      await db.query(`INSERT INTO regen_article_settings(id,settings,revision) VALUES(1,$1,1)`,
        [{ authors, minimumWords: 300, categories: 'Panduan, Kualitas, Katalog', language: 'en' }])
    }
  }
  return { bylinesRenamed: renamed.rowCount, referencesAdded: added, articlesChanged: changed.size, articlesWithSourcesChecked: targets.length }
}

async function run() {
  const mode = process.argv[2]
  if (!['--check', '--apply'].includes(mode)) throw new Error('Choose --check or --apply.')
  const connectionString = process.env.REGEN_ARTICLES_DATABASE_URL || process.env.WORKFLOW_POSTGRES_URL
  if (!connectionString) throw new Error('Article database is not configured.')
  const db = new Client({ connectionString })
  await db.connect()
  try {
    await db.query('BEGIN')
    await db.query("SET LOCAL lock_timeout='4s'")
    const summary = await applyEditorialChanges(db)
    await db.query(mode === '--apply' ? 'COMMIT' : 'ROLLBACK')
    console.log(JSON.stringify({ mode, ...summary }))
  } catch (error) {
    await db.query('ROLLBACK')
    throw error
  } finally {
    await db.end()
  }
}

module.exports = { applyEditorialChanges, references }
if (require.main === module) run().catch(error => { console.error(error.message); process.exitCode = 1 })
