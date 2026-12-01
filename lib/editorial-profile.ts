import { SITE_NAME, SITE_URL } from './site-seo'

export const EDITOR_NAME = 'Michael Budiman'
export const EDITOR_PATH = '/id/redaksi/michael-budiman'
export const EDITOR_BIO = 'Michael Budiman adalah redaktur Regen Longevity Lab. Ia menulis tentang riset peptida, metabolisme, dan penuaan untuk pembaca berbahasa Indonesia.'

export function isRegenEditor(name: string) {
  return name.trim().toLowerCase() === EDITOR_NAME.toLowerCase()
}

export const editorPerson = {
  '@type': 'Person',
  '@id': SITE_URL + EDITOR_PATH + '#person',
  url: SITE_URL + EDITOR_PATH,
  name: EDITOR_NAME,
  description: EDITOR_BIO,
  jobTitle: 'Redaktur',
  worksFor: { '@type': 'Organization', '@id': SITE_URL + '/#organization', name: SITE_NAME, url: SITE_URL + '/' },
}
