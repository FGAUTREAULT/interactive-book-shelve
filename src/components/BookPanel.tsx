import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { isMastered, masteredCount, type Book, type Chapter } from '../data/library'
import { TIMING } from './HeldBook'

interface Props {
  book: Book
  /** Reports the card's height, so the book's spine can be sized to it. */
  onHeight: (height: number) => void
  /** Position and width on screen (from App, which also places the book's spine against it). */
  place: CSSProperties
  /** Tallest the card may be; chapters that don't fit flow to the next page. */
  maxHeight: number
}

/** How much of the summary page 1 shows. Short screens trade it for room for chapters. */
type SummaryMode = 'full' | 'short' | 'none'
const SUMMARY_MODES: SummaryMode[] = ['full', 'short', 'none']

const STATE_STYLE: Record<Chapter['state'], string> = {
  mastered: 'bg-emerald-400/20 text-emerald-200 ring-emerald-300/40',
  known: 'bg-sky-400/20 text-sky-200 ring-sky-300/40',
  'in progress': 'bg-amber-400/20 text-amber-200 ring-amber-300/40',
  'not started': 'bg-white/5 text-white/45 ring-white/10',
}

// Must match the classes below: p-6 on the card, mt-5 on the list, space-y-2 between chapters.
const CARD_PAD = 48
const LIST_MT = 20
const GAP = 8

function formatDate(iso?: string) {
  if (!iso) return ''
  const d = new Date(`${iso}T00:00:00`)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** Hover label shown under an icon, right-aligned so it stays inside the card. */
function Tooltip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="group relative inline-flex" aria-label={label} role="img">
      {children}
      <span className="pointer-events-none absolute right-0 top-full z-20 mt-1.5 whitespace-nowrap rounded-md bg-slate-900/95 px-2 py-1 text-[11px] text-white opacity-0 ring-1 ring-white/15 transition-opacity group-hover:opacity-100">
        {label}
      </span>
    </span>
  )
}

function MasteredTick({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5">
      <circle cx="12" cy="12" r="10" className={on ? 'fill-emerald-400' : 'fill-none stroke-white/30'} strokeWidth="1.5" />
      <path
        d="M7.5 12.5l3 3 6-6.5"
        fill="none"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={on ? 'stroke-slate-950' : 'stroke-white/30'}
      />
    </svg>
  )
}

// Rosette with two ribbon tails; scallops around a centre disc.
const SCALLOPS = Array.from({ length: 10 }, (_, i) => {
  const a = (i / 10) * 2 * Math.PI
  return [12 + 6.2 * Math.cos(a), 9.5 + 6.2 * Math.sin(a)]
})

function Cockade({ on }: { on: boolean }) {
  const tail = on ? 'fill-amber-600' : 'fill-white/15'
  const rim = on ? 'fill-amber-400' : 'fill-white/25'
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5">
      <path d="M9 14l-3 9 3-1.6 1.6 2.6L12.5 16z" className={tail} />
      <path d="M15 14l3 9-3-1.6-1.6 2.6L11.5 16z" className={tail} />
      {SCALLOPS.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="2.3" className={rim} />
      ))}
      <circle cx="12" cy="9.5" r="6.4" className={rim} />
      <circle cx="12" cy="9.5" r="3.9" className={on ? 'fill-amber-200 stroke-amber-600' : 'fill-white/10 stroke-white/30'} strokeWidth="1" />
    </svg>
  )
}

/** Top-right corner: book status, mastered tick, one cockade per certification. */
function BookBadges({ book }: { book: Book }) {
  const mastered = isMastered(book)
  return (
    <div className="flex shrink-0 items-center gap-1">
      <span className="mr-1 rounded-full bg-white/10 px-2.5 py-0.5 text-xs text-white/70">{book.status}</span>
      <Tooltip label={mastered ? 'Subject mastered' : 'Not mastered yet'}>
        <MasteredTick on={mastered} />
      </Tooltip>
      {book.certifications.length ? (
        book.certifications.map((c) => (
          <Tooltip key={c} label={c}>
            <Cockade on />
          </Tooltip>
        ))
      ) : (
        <Tooltip label="Not certified">
          <Cockade on={false} />
        </Tooltip>
      )}
    </div>
  )
}

/** Page 1 header: category, title, summary and mastery bar. Tighter when the summary is shortened or dropped. */
function BookHeader({ book, summary = 'full' }: { book: Book; summary?: SummaryMode }) {
  const compact = summary !== 'full'
  const done = masteredCount(book)
  const total = book.chapters.length
  const pct = total ? Math.round((done / total) * 100) : 0
  return (
    <div className="flow-root">
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-xs font-semibold uppercase tracking-[0.15em] text-amber-300">{book.category}</p>
        <BookBadges book={book} />
      </div>
      <h2 className={`mt-1 font-semibold tracking-tight ${compact ? 'text-2xl' : 'text-3xl'}`}>{book.title}</h2>
      {book.summary && summary !== 'none' && (
        <p className={`mt-3 text-sm leading-relaxed text-white/75 ${summary === 'short' ? 'line-clamp-2' : ''}`}>{book.summary}</p>
      )}
      <div className={compact ? 'mt-4' : 'mt-6'}>
        <div className="flex justify-between text-xs text-white/60">
          <span>Mastery</span>
          <span>
            {done} / {total} chapters
          </span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400"
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.6, delay: 0.15, ease: 'easeOut' }}
          />
        </div>
      </div>
    </div>
  )
}

/** Header of the following pages: a reminder of which book this is. */
function ContinuedHeader({ book }: { book: Book }) {
  return (
    <div className="flow-root">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">{book.category}</p>
      <h2 className="mt-1 text-xl font-semibold tracking-tight">
        {book.title} <span className="font-normal text-white/50">· chapters</span>
      </h2>
    </div>
  )
}

/** One row: Number  Title (percent)  Tag. The percent shows only while in progress; not started has no tag. */
function ChapterItem({ chapter: c, index }: { chapter: Chapter; index: number }) {
  const started = c.state !== 'not started'
  return (
    <li className="flex h-11 items-center gap-3 rounded-lg bg-white/[0.04] px-3">
      <span className="w-5 shrink-0 text-right text-xs tabular-nums text-white/40">{index + 1}</span>
      <p className={`min-w-0 flex-1 truncate text-sm ${started ? 'text-white' : 'text-white/55'}`}>
        {c.name}
        {c.state === 'in progress' && c.latestScore !== undefined && (
          <span className="font-semibold tabular-nums text-amber-300"> ({c.latestScore}%)</span>
        )}
      </p>
      {started && (
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ring-1 ${STATE_STYLE[c.state]}`}>
          {c.state}
          {c.date && ` · ${formatDate(c.date)}`}
        </span>
      )}
    </li>
  )
}

function PageFooter({ page, pages, onPrev, onNext }: { page: number; pages: number; onPrev: () => void; onNext: () => void }) {
  const btn = 'rounded-full px-3 py-1 text-xs font-medium ring-1 ring-white/20 transition hover:bg-white/10'
  return (
    <div className="flex items-center justify-between pt-4">
      <button type="button" onClick={onPrev} className={`${btn} ${page === 0 ? 'invisible' : ''}`}>
        ‹ Back
      </button>
      <span className="text-xs tabular-nums text-white/50">
        {page + 1} / {pages}
      </span>
      <button type="button" onClick={onNext} className={`${btn} ${page === pages - 1 ? 'invisible' : ''}`}>
        Next ›
      </button>
    </div>
  )
}

const slide = {
  enter: (dir: number) => ({ x: dir > 0 ? '100%' : '-100%', opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (dir: number) => ({ x: dir > 0 ? '-100%' : '100%', opacity: 0 }),
}

type Layout = { ranges: [number, number][]; height?: number; summary: SummaryMode }

export function BookPanel({ book, onHeight, place, maxHeight }: Props) {
  const total = book.chapters.length
  const measureRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLElement>(null)
  const [layout, setLayout] = useState<Layout>({ ranges: [[0, total]], summary: 'full' })
  const [[page, dir], setPage] = useState<[number, number]>([0, 0])

  // Measure a hidden copy of each part, then put as many chapters on each page
  // as fit in the card's maximum height, so the card never needs a scrollbar.
  useLayoutEffect(() => {
    const el = measureRef.current
    if (!el) return
    const compute = () => {
      const [full, short, none, continued, item, footer] = Array.from(el.children) as HTMLElement[]
      const fit = (top: number, withFooter: boolean) => {
        const room = maxHeight - CARD_PAD - top - LIST_MT - (withFooter ? footer.offsetHeight : 0) - 2
        return Math.floor((room + GAP) / (item.offsetHeight + GAP))
      }
      // Chapters page 1 holds with each header, the fullest first. On short screens the
      // summary is shortened, then dropped, so at least one chapter shows, ideally two.
      const options = [full, short, none].map((header, i) => {
        const all = fit(header.offsetHeight, false) >= total
        return { summary: SUMMARY_MODES[i], all, first: all ? total : fit(header.offsetHeight, true) }
      })
      const want = Math.min(2, total)
      const pick =
        options.find((o) => o.first >= want) ?? options.find((o) => o.first >= 1) ?? options[options.length - 1]
      if (pick.all) {
        setLayout({ ranges: [[0, total]], summary: pick.summary })
        return
      }
      const ranges: [number, number][] = []
      let start = 0
      let perPage = Math.max(1, pick.first)
      while (start < total) {
        ranges.push([start, Math.min(total, start + perPage)])
        start += perPage
        perPage = Math.max(1, fit(continued.offsetHeight, true))
      }
      setLayout({ ranges, height: maxHeight, summary: pick.summary })
    }
    compute()
    const observer = new ResizeObserver(compute)
    observer.observe(el)
    return () => observer.disconnect()
  }, [book, total, maxHeight])

  // offsetHeight ignores the swing transform, so it is the card's real height.
  useLayoutEffect(() => {
    const el = cardRef.current
    if (!el) return
    const report = () => onHeight(el.offsetHeight)
    report()
    const observer = new ResizeObserver(report)
    observer.observe(el)
    return () => observer.disconnect()
  }, [onHeight])

  const pages = layout.ranges.length
  const current = Math.min(page, pages - 1)
  const [from, to] = layout.ranges[current]
  const paged = pages > 1
  const go = (step: number) => setPage([Math.min(pages - 1, Math.max(0, current + step)), step])

  return (
    // Fades in as the book's cover fades out, so the card takes the cover's place beside the spine (HeldBook).
    <motion.aside
      ref={cardRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { delay: TIMING.fadeDelay, duration: TIMING.fade } }}
      exit={{ opacity: 0, transition: { duration: TIMING.closeFade } }}
      onClick={(e) => e.stopPropagation()}
      style={{ ...place, height: layout.height }}
      className="fixed z-10 flex flex-col overflow-hidden rounded-r-2xl border border-l-0 border-white/15 bg-slate-950/55 p-6 text-white shadow-2xl shadow-black/50 backdrop-blur-xl"
    >
      {/* Invisible copies used only to measure heights at the card's current width. */}
      <div ref={measureRef} inert className="pointer-events-none invisible absolute inset-x-6 top-0">
        {SUMMARY_MODES.map((mode) => (
          <BookHeader key={mode} book={book} summary={mode} />
        ))}
        <ContinuedHeader book={book} />
        <ol>{total > 0 && <ChapterItem chapter={book.chapters[0]} index={0} />}</ol>
        <PageFooter page={0} pages={2} onPrev={() => {}} onNext={() => {}} />
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden">
        <AnimatePresence initial={false} custom={dir}>
          <motion.div
            key={current}
            custom={dir}
            variants={slide}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.35, ease: 'easeInOut' }}
            className={paged ? 'absolute inset-0' : ''}
          >
            {current === 0 ? <BookHeader book={book} summary={layout.summary} /> : <ContinuedHeader book={book} />}
            <ol className="mt-5 space-y-2">
              {book.chapters.slice(from, to).map((c, i) => (
                <ChapterItem key={c.name} chapter={c} index={from + i} />
              ))}
            </ol>
          </motion.div>
        </AnimatePresence>
      </div>

      {paged && <PageFooter page={current} pages={pages} onPrev={() => go(-1)} onNext={() => go(1)} />}
    </motion.aside>
  )
}
