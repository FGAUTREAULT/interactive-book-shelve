import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { AnimatePresence } from 'framer-motion'
import { Bookshelf, slotRect } from './components/Bookshelf'
import { ShelfBook } from './components/ShelfBook'
import { BookPanel } from './components/BookPanel'
import { HeldBook, spineWidthFor } from './components/HeldBook'
import { books } from './data/library'
import { hotspots } from './data/hotspots'
import { useWindowSize } from './lib/useWindowSize'

const interactive = books.filter((b) => hotspots[b.slug])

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

export default function App() {
  // Hover previews the book (its cover, face-on); a click takes it off the shelf and opens it.
  const [hovered, setHovered] = useState<string | null>(null)
  // A link with ?book=<slug or title> opens that book straight away.
  const [opened, setOpened] = useState<string | null>(bookFromUrl)
  // Stays set until the book is back on the shelf, after the closing animation.
  const [taken, setTaken] = useState<string | null>(() => opened)
  const [cardHeight, setCardHeight] = useState<number | null>(null)
  const closeTimer = useRef<number | undefined>(undefined)
  // Whether the page is in full screen because a book was opened sideways.
  const ownFullscreen = useRef(false)
  const { w, h } = useWindowSize()

  // Turned back to portrait: leave the full screen this page asked for.
  useEffect(() => {
    if (h > w && ownFullscreen.current && document.fullscreenElement) {
      ownFullscreen.current = false
      document.exitFullscreen().catch(() => {})
    }
  }, [w, h])

  // Keep the address shareable: ?book=<slug> while a book is open, nothing otherwise.
  // replaceState, so opening and closing books doesn't fill the back history.
  useEffect(() => {
    const url = new URL(window.location.href)
    if (opened) url.searchParams.set('book', opened)
    else url.searchParams.delete('book')
    if (url.href !== window.location.href) window.history.replaceState(null, '', url)
  }, [opened])

  const openedBook = interactive.find((b) => b.slug === opened)
  // The book in hand: previewed on hover, or opened on click.
  const heldBook = openedBook ?? interactive.find((b) => b.slug === hovered)

  const preview = (slug: string) => {
    window.clearTimeout(closeTimer.current)
    setHovered(slug)
  }
  // Short delay so the pointer can travel from the shelf to the floating book.
  const scheduleClose = () => {
    window.clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => setHovered(null), 500)
  }
  const toggleOpen = (slug: string) => {
    setHovered(null)
    if (opened === slug) {
      setOpened(null)
    } else {
      setOpened(slug)
      setTaken(slug)
      // Phones and tablets held sideways: open in full screen so the card gets the whole
      // height (ignored where the browser doesn't allow it, such as Safari on iPhone).
      // Portrait has room enough, and full screen there makes the book too big.
      if (w > h && window.matchMedia('(pointer: coarse)').matches && !document.fullscreenElement) {
        document.documentElement
          .requestFullscreen?.()
          .then(() => (ownFullscreen.current = true))
          .catch(() => {})
      }
    }
  }
  const close = () => setOpened(null)
  const onCardHeight = useCallback((height: number) => setCardHeight(height), [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpened(null)
        setHovered(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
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
  // The held book's slot on the shelf, for this window size.
  const from = heldBook ? slotRect(hotspots[heldBook.slug], w, h) : null

  return (
    <>
      <Bookshelf onBackgroundClick={close}>
        {interactive.map((b) => (
          <ShelfBook
            key={b.slug}
            spot={hotspots[b.slug]}
            title={b.title}
            state={taken === b.slug || opened === b.slug ? 'taken' : hovered === b.slug ? 'hover' : 'rest'}
            onEnter={() => !opened && !taken && preview(b.slug)}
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

      {/* custom: whether the book was open when it leaves, so the cover fades back in before it goes home. */}
      <AnimatePresence custom={!!opened || !!taken} onExitComplete={() => setTaken(null)}>
        {heldBook && from && (
          <HeldBook
            key={heldBook.slug}
            from={from}
            category={heldBook.category}
            title={heldBook.title}
            stage={opened === heldBook.slug ? 'open' : 'preview'}
            card={opened ? card : null}
            onEnter={() => preview(heldBook.slug)}
            onLeave={scheduleClose}
            onClick={() => toggleOpen(heldBook.slug)}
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
