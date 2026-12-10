import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { Bookshelf } from './components/Bookshelf'
import { ShelfBook } from './components/ShelfBook'
import { BookPanel } from './components/BookPanel'
import { HeldBook, spineWidthFor } from './components/HeldBook'
import { books } from './data/library'
import { hotspots } from './data/hotspots'
import { useWindowSize } from './lib/useWindowSize'

const interactive = books.filter((b) => hotspots[b.slug])

// Must match BookPanel's desktop placement (md:right-8, md:w-[420px]) and phone margin (bottom-3).
const CARD_RIGHT = 32
const CARD_WIDTH = 420
const MARGIN = 12

export default function App() {
  // Hover previews the book (its cover, face-on); a click takes it off the shelf and opens it.
  const [hovered, setHovered] = useState<string | null>(null)
  const [opened, setOpened] = useState<string | null>(null)
  // Stays set until the book is back on the shelf, after the closing animation.
  const [taken, setTaken] = useState<string | null>(null)
  const [from, setFrom] = useState<DOMRect | null>(null)
  const [cardHeight, setCardHeight] = useState<number | null>(null)
  const closeTimer = useRef<number | undefined>(undefined)
  const { w, h } = useWindowSize()

  const openedBook = interactive.find((b) => b.slug === opened)
  // The book in hand: previewed on hover, or opened on click.
  const heldBook = openedBook ?? interactive.find((b) => b.slug === hovered)

  const preview = (slug: string, rect?: DOMRect) => {
    window.clearTimeout(closeTimer.current)
    setHovered(slug)
    if (rect) setFrom(rect)
  }
  // Short delay so the pointer can travel from the shelf to the floating book.
  const scheduleClose = () => {
    window.clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => setHovered(null), 500)
  }
  const toggleOpen = (slug: string, rect: DOMRect) => {
    setFrom(rect)
    setHovered(null)
    if (opened === slug) {
      setOpened(null)
    } else {
      setOpened(slug)
      setTaken(slug)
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

  // Where the card sits, so the book can be carried to it.
  const wide = w >= 768
  const spineWidth = cardHeight ? spineWidthFor(cardHeight) : 0
  const card = cardHeight
    ? {
        left: wide ? w - CARD_RIGHT - CARD_WIDTH : MARGIN + spineWidth,
        top: wide ? (h - cardHeight) / 2 : h - MARGIN - cardHeight,
        height: cardHeight,
      }
    : null

  return (
    <>
      <Bookshelf onBackgroundClick={close}>
        {interactive.map((b) => (
          <ShelfBook
            key={b.slug}
            spot={hotspots[b.slug]}
            title={b.title}
            state={taken === b.slug || opened === b.slug ? 'taken' : hovered === b.slug ? 'hover' : 'rest'}
            onEnter={(rect) => !opened && !taken && preview(b.slug, rect)}
            onLeave={scheduleClose}
            onClick={(rect) => toggleOpen(b.slug, rect)}
          />
        ))}
      </Bookshelf>

      <header className="pointer-events-none fixed left-6 top-5 z-10 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]">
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
            onClick={() => toggleOpen(heldBook.slug, from)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {openedBook && (
          <BookPanel
            key={openedBook.slug}
            book={openedBook}
            onHeight={onCardHeight}
            mobileLeft={MARGIN + spineWidth}
          />
        )}
      </AnimatePresence>
    </>
  )
}
