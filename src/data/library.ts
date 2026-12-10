// Reads the book pages (books/*.md, synced from the private learning log) at build time.
// Format: skills/continuous-learning/references/library-format.md

export type ChapterState = 'not started' | 'in progress' | 'mastered' | 'known'

export interface Chapter {
  name: string
  state: ChapterState
  date?: string
  /** Last percentage in the score history, e.g. 90 for "70% ..., revised to 90%". */
  latestScore?: number
}

export interface Book {
  slug: string
  title: string
  category: string
  status: string
  summary?: string
  certifications: string[]
  chapters: Chapter[]
}

const pages = import.meta.glob('../../books/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

function headerField(md: string, field: string): string | undefined {
  // [ \t]* not \s*: an empty field must not swallow the next line.
  return md.match(new RegExp(`^${field}:[ \\t]*(.*)$`, 'm'))?.[1].trim() || undefined
}

function parseChapters(md: string): Chapter[] {
  const section = md.split(/^## Chapters\s*$/m)[1]?.split(/^## /m)[0] ?? ''
  const rows = section
    .split('\n')
    .filter((line) => line.trim().startsWith('|'))
    .slice(2) // header + separator

  return rows.map((row) => {
    const [name, status, concepts] = row.split('|').slice(1, -1).map((c) => c.trim())
    const [, state, date] = status.match(/^(not started|in progress|mastered|known)\s*(\S+)?/) ?? []
    const scores = [...(concepts ?? '').matchAll(/(\d+)%/g)]
    return {
      name,
      state: (state ?? 'not started') as ChapterState,
      date,
      latestScore: scores.length ? Number(scores[scores.length - 1][1]) : undefined,
    }
  })
}

export const books: Book[] = Object.entries(pages).map(([path, md]) => ({
  slug: path.split('/').pop()!.replace(/\.md$/, ''),
  title: md.match(/^# (.+)$/m)?.[1].trim() ?? '',
  category: headerField(md, 'Category') ?? '',
  status: headerField(md, 'Status') ?? '',
  summary: headerField(md, 'Summary'),
  certifications: (headerField(md, 'Certifications') ?? '')
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean),
  chapters: parseChapters(md),
}))

export function masteredCount(book: Book): number {
  return book.chapters.filter((c) => c.state === 'mastered' || c.state === 'known').length
}

/** The whole subject is mastered once every chapter is mastered or known. */
export function isMastered(book: Book): boolean {
  return book.chapters.length > 0 && masteredCount(book) === book.chapters.length
}
