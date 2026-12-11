import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { AnimatePresence } from 'framer-motion'
import { Bookshelf, slotRect, stageScale } from './components/Bookshelf'
import { ShelfBook } from './components/ShelfBook'
import { BookPanel } from './components/BookPanel'
import { HeldBook, spineWidthFor, TIMING, type Leave } from './components/HeldBook'
import { books } from './data/library'
import { SHELF_ROWS } from './data/hotspots'
import { placeBooks } from './lib/placement'
import { pulledRect, pullOut } from './lib/perspective'
import { useWindowSize } from './lib/useWindowSize'

// Where each book stands: its category's row on the shelf.
const spots = placeBooks(books, SHELF_ROWS)
const interactive = books.filter((b) => spots[b.slug])

/** Lowercase, with runs of spaces, dashes and underscores folded to one dash. */
const normalize = (s: string) => s.trim().toLowerCase().replace(/[\s_-]+/g, '-')

/** The book named in `?book=` (its slug, or its title), if it is on the shelf. */
function bookFromUrl(): string | null {
  const name = new URLSearchParams(window.location.search).get('book')
  if (!name) return null
  const key = normalize(name)
  const book =
    interactive.find((b) => normalize(b.slug) === key) ?? interactive.find((b) => normalize(b.title) === key)
  return book?.slug ?? null
}

// Card placement (px): beside the book on wide or landscape screens, along the bottom on portrait phones.
const CARD_RIGHT = 32
const CARD_WIDTH = 420
const MARGIN = 12

// Seconds a hovered book stays pulled out on the shelf before it's shown big: the pull-out
// (ShelfBook's spring) settles first, so the two movements don't overlap.
const PREVIEW_DELAY = 0.7
// Seconds a clicked book is held big, whole cover facing the visitor, before it opens.
const OPEN_PAUSE = 0.5
// Idle shelf (seconds): a nudge after a random wait between `min` and `max` (the first
// one too), each book staying out `hold`. `depth`: how far out, 1 being the hover pull-out.
const NUDGE = { min: 5, max: 15, hold: 0.9, depth: 0.45 }
const nudgeWait = () => (NUDGE.min + Math.random() * (NUDGE.max - NUDGE.min)) * 1000

/** A book out of its slot (HeldBook): whether it left pulled out (hover), and whether it was opened. */
interface Out {
  pulled: boolean
  opened: boolean
}

export default function App() {
  // Hover pulls the book a third out of the shelf; after PREVIEW_DELAY it's shown big
  // (its cover, face-on). A click takes it off the shelf and opens it.
  const [hovered, setHovered] = useState<string | null>(null)
  const [previewed, setPreviewed] = useState<string | null>(null)
  // A link with ?book=<slug or title> opens that book straight away.
  const [opened, setOpened] = useState<string | null>(bookFromUrl)
  // Books out of their slot: added when shown big or opened, removed once each is back on
  // the shelf, so several can be in flight (one going home while the next one comes out).
  const [out, setOut] = useState<ReadonlyMap<string, Out>>(
    () => new Map(opened ? [[opened, { pulled: false, opened: true }]] : []),
  )
  const [cardHeight, setCardHeight] = useState<number | null>(null)
  // A clicked book, shown big for a moment before it opens.
  const [opening, setOpening] = useState<string | null>(null)
  const closeTimer = useRef<number | undefined>(undefined)
  const previewTimer = useRef<number | undefined>(undefined)
  const openTimer = useRef<number | undefined>(undefined)
  // When the book shown big started coming out, to know when it has arrived; and when
  // the hovered book started coming out of the shelf.
  const previewSince = useRef(0)
  const hoverSince = useRef(0)
  // Idle: a shelf book now and then comes a little way out and back, in turn, to show
  // they can be picked (on touch screens, which have no hover, the only such hint).
  const [nudged, setNudged] = useState<string | null>(null)
  const nudgeTurn = useRef(0)
  // Whether the page is in full screen because the phone was turned sideways, and whether
  // the visitor left that full screen themselves (then it isn't asked again until the
  // phone is turned upright and back).
  const ownFullscreen = useRef(false)
  const declinedFullscreen = useRef(false)
  const { w, h } = useWindowSize()

  // Phones and tablets: full screen while held sideways, so the shelf and the card get the
  // whole height; never upright, where there's room enough and the book would be too big.
  // Ignored where the browser has no full screen for pages (Safari on iPhone). Browsers may
  // refuse it without a tap: then it's asked again on the next tap.
  useEffect(() => {
    if (!window.matchMedia('(pointer: coarse)').matches) return
    if (h >= w) {
      declinedFullscreen.current = false
      if (ownFullscreen.current && document.fullscreenElement) {
        ownFullscreen.current = false
        document.exitFullscreen().catch(() => {})
      }
      return
    }
    const root = document.documentElement
    if (document.fullscreenElement || declinedFullscreen.current || !root.requestFullscreen) return
    let cancelled = false
    const enter = () =>
      root.requestFullscreen().then(
        () => {
          ownFullscreen.current = true
          return true
        },
        () => false,
      )
    const onTap = () => {
      window.removeEventListener('pointerup', onTap, true)
      if (!cancelled && !document.fullscreenElement) void enter()
    }
    void enter().then((ok) => {
      if (!ok && !cancelled) window.addEventListener('pointerup', onTap, true)
    })
    return () => {
      cancelled = true
      window.removeEventListener('pointerup', onTap, true)
    }
  }, [w, h])

  // Full screen left by the visitor (back button, swipe) while still sideways: respect it.
  useEffect(() => {
    const onChange = () => {
      if (document.fullscreenElement || !ownFullscreen.current) return
      ownFullscreen.current = false
      if (window.innerWidth > window.innerHeight) declinedFullscreen.current = true
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  // Keep the address shareable: ?book=<slug> while a book is open, nothing otherwise.
  // replaceState, so opening and closing books doesn't fill the back history.
  useEffect(() => {
    const url = new URL(window.location.href)
    if (opened) url.searchParams.set('book', opened)
    else url.searchParams.delete('book')
    if (url.href !== window.location.href) window.history.replaceState(null, '', url)
  }, [opened])

  const openedBook = interactive.find((b) => b.slug === opened)
  // The book in hand: shown big (after a hover, or while it's about to open), or open.
  const heldBook = openedBook ?? interactive.find((b) => b.slug === previewed)
  // A book open, about to open, or still on its way home: the shelf waits (no big
  // preview on hover, no glow).
  const busy = !!opened || !!opening || [...out.values()].some((o) => o.opened)

  const takeOut = (slug: string, o: Out) => setOut((m) => new Map(m).set(slug, o))
  const backHome = (slug: string) =>
    setOut((m) => {
      const rest = new Map(m)
      rest.delete(slug)
      return rest
    })

  // A book flying between the shelf and the big pose, either way: clicks on it are
  // ignored until it has landed (an open book or one about to open never reacts).
  const inFlight = (slug: string) =>
    (out.has(slug) && slug !== previewed && slug !== opened) || // on its way home
    (slug === previewed && (performance.now() - previewSince.current) / 1000 < TIMING.preview) // coming out

  const showBig = (slug: string, pulled: boolean) => {
    setPreviewed(slug)
    previewSince.current = performance.now()
    takeOut(slug, { pulled, opened: false })
  }

  const preview = (slug: string) => {
    window.clearTimeout(closeTimer.current)
    // Already shown big: the pointer just moved onto it.
    if (slug === previewed) return
    if (slug !== hovered) hoverSince.current = performance.now()
    setHovered(slug)
    window.clearTimeout(previewTimer.current)
    // While a book is open, about to open or on its way home, the hovered book only comes
    // out of the shelf: the place for a book shown big is taken.
    if (busy) return
    setPreviewed(null)
    previewTimer.current = window.setTimeout(() => showBig(slug, true), PREVIEW_DELAY * 1000)
  }
  // Short delay so the pointer can travel from the shelf to the floating book. A preview
  // that hasn't shown yet is called off at once. A book about to open stays.
  const scheduleClose = () => {
    window.clearTimeout(closeTimer.current)
    window.clearTimeout(previewTimer.current)
    closeTimer.current = window.setTimeout(() => {
      setHovered(null)
      if (!openTimer.current) setPreviewed(null)
    }, 500)
  }
  // A click or tap plays the whole hover sequence, whatever is done already: the book
  // comes a third out of the shelf (PREVIEW_DELAY), is shown big, whole cover facing the
  // visitor (TIMING.preview), held there OPEN_PAUSE, then opens. On touch screens, which
  // have no hover, that's how the pull-out shows. An open book goes home at once.
  const toggleOpen = (slug: string) => {
    if (opened === slug || opening === slug || inFlight(slug)) return
    window.clearTimeout(closeTimer.current)
    window.clearTimeout(previewTimer.current)
    window.clearTimeout(openTimer.current)
    const since = (t: number) => (performance.now() - t) / 1000
    const pulledFor = hovered === slug ? since(hoverSince.current) : 0
    setHovered(null)
    setOpened(null)
    setOpening(slug) // keeps it pulled out on the shelf until it's shown big
    const openAfter = (wait: number) => {
      openTimer.current = window.setTimeout(() => {
        openTimer.current = undefined
        setOpening(null)
        setPreviewed(null)
        setOpened(slug)
        takeOut(slug, { pulled: true, opened: true })
      }, wait * 1000)
    }
    if (previewed === slug) {
      openAfter(OPEN_PAUSE + Math.max(0, TIMING.preview - since(previewSince.current)))
    } else {
      setPreviewed(null)
      openTimer.current = window.setTimeout(
        () => {
          showBig(slug, true)
          openAfter(TIMING.preview + OPEN_PAUSE)
        },
        Math.max(0, PREVIEW_DELAY - pulledFor) * 1000,
      )
    }
  }
  // Everything back on the shelf, a book about to open included.
  const closeAll = () => {
    window.clearTimeout(previewTimer.current)
    window.clearTimeout(openTimer.current)
    openTimer.current = undefined
    setOpening(null)
    setOpened(null)
    setHovered(null)
    setPreviewed(null)
  }
  const close = closeAll

  // Nothing happening: nudge the books one after the other, until a book is hovered,
  // tapped or clicked. Not for visitors who asked for less motion.
  const idle = !busy && !hovered && !previewed && out.size === 0
  useEffect(() => {
    if (!idle || !interactive.length) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let timer: number
    const next = () => {
      setNudged(interactive[nudgeTurn.current++ % interactive.length].slug)
      timer = window.setTimeout(() => {
        setNudged(null)
        timer = window.setTimeout(next, nudgeWait())
      }, NUDGE.hold * 1000)
    }
    timer = window.setTimeout(next, nudgeWait())
    return () => {
      window.clearTimeout(timer)
      setNudged(null)
    }
  }, [idle])

  const onCardHeight = useCallback((height: number) => setCardHeight(height), [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAll()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // closeAll only uses state setters and refs: the first one is good for good.
  }, [])

  // Where the card sits, so the book can be carried to it. Side layout on wide screens
  // and on phones held sideways; short screens (sideways phones) use the whole height.
  const side = w >= 768 || w > h
  const roomy = h >= 500
  const spineWidth = cardHeight ? spineWidthFor(cardHeight) : 0
  const cardWidth = Math.min(CARD_WIDTH, Math.round(w * 0.6))
  const cardLeft = side ? w - (w >= 768 && roomy ? CARD_RIGHT : MARGIN) - cardWidth : MARGIN + spineWidth
  const maxCardHeight = Math.floor(side ? (roomy ? h * 0.85 : h - 2 * MARGIN) : h * 0.6)
  const place: CSSProperties = side
    ? { left: cardLeft, width: cardWidth, top: '50%', translate: '0 -50%' }
    : { left: cardLeft, right: MARGIN, bottom: MARGIN }
  const card = cardHeight
    ? { left: cardLeft, top: side ? (h - cardHeight) / 2 : h - MARGIN - cardHeight, height: cardHeight }
    : null
  // Where the held book leaves the shelf and goes back to, for this window size: its
  // slot, or the place it's pulled out to on hover.
  const scale = stageScale(w, h)
  const from = heldBook
    ? pulledRect(slotRect(spots[heldBook.slug], w, h), out.get(heldBook.slug)?.pulled ? pullOut(spots[heldBook.slug], 1) : null, scale)
    : null

  return (
    <>
      <Bookshelf onBackgroundClick={close}>
        {interactive.map((b) => (
          <ShelfBook
            key={b.slug}
            spot={spots[b.slug]}
            title={b.title}
            state={
              out.has(b.slug) || opened === b.slug
                ? 'taken'
                : hovered === b.slug || opening === b.slug
                  ? 'hover'
                  : 'rest'
            }
            nudge={nudged === b.slug ? NUDGE.depth : 0}
            leftPulled={out.get(b.slug)?.pulled ?? false}
            glowing={!busy}
            scale={scale}
            onEnter={() => preview(b.slug)}
            onLeave={scheduleClose}
            onClick={() => toggleOpen(b.slug)}
          />
        ))}
      </Bookshelf>

      {/* On short screens (phones held sideways) the open book and card need the room. */}
      <header
        className={`pointer-events-none fixed left-6 top-5 z-10 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)] transition-opacity duration-300 ${opened && !roomy ? 'opacity-0' : ''}`}
      >
        <h1 className="text-lg font-semibold tracking-wide">Continuous Learning</h1>
        <p className="text-xs text-white/70">Hover a glowing book to preview it, click or tap to open it.</p>
      </header>

      {/* custom: how the leaving book goes home (HeldBook's Leave). */}
      <AnimatePresence custom={(opened || opening ? 'switch' : busy ? 'close' : 'preview') satisfies Leave}>
        {heldBook && from && (
          <HeldBook
            key={heldBook.slug}
            from={from}
            slope={spots[heldBook.slug].slope}
            category={heldBook.category}
            title={heldBook.title}
            stage={opened === heldBook.slug ? 'open' : 'preview'}
            card={opened ? card : null}
            cardLeft={cardLeft}
            onEnter={() => preview(heldBook.slug)}
            onLeave={scheduleClose}
            onClick={() => toggleOpen(heldBook.slug)}
            onHome={() => backHome(heldBook.slug)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {openedBook && (
          <BookPanel
            key={openedBook.slug}
            book={openedBook}
            onHeight={onCardHeight}
            place={place}
            maxHeight={maxCardHeight}
          />
        )}
      </AnimatePresence>
    </>
  )
}
