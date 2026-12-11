import type { ReactNode } from 'react'
import { IMAGE, SHELF, type Spot } from '../data/hotspots'

const RATIO = IMAGE.width / IMAGE.height

/** Screen px per photo px, for this window size (the stage below covers the window). */
export function stageScale(w: number, h: number) {
  return Math.max(w, h * RATIO) / IMAGE.width
}

/**
 * Screen box of a book's slot (ShelfBook's hit area) for this window size, mirroring
 * the stage below. Recomputed on resize, so a book in hand always knows where home is,
 * even after the page goes full screen.
 */
export function slotRect(spot: Spot, w: number, h: number) {
  const width = Math.max(w, h * RATIO)
  const height = width / RATIO
  const top = (h - height) / 2
  return new DOMRect(
    (width * (spot.x - SHELF.hitWidth / 2)) / 100,
    top + (height * (spot.y - spot.height / 2)) / 100,
    (width * SHELF.hitWidth) / 100,
    (height * spot.height) / 100,
  )
}

/**
 * The photo as a full-screen background. The stage keeps the image's aspect
 * ratio and covers the viewport, so hotspots placed in % stay on their book.
 * It is pinned to the left edge so the shelves stay visible on narrow screens.
 */
export function Bookshelf({ children, onBackgroundClick }: { children: ReactNode; onBackgroundClick: () => void }) {
  return (
    <div className="fixed inset-0 overflow-hidden" onClick={onBackgroundClick}>
      <div
        className="absolute left-0 top-1/2 -translate-y-1/2"
        style={{ width: `max(100vw, 100dvh * ${RATIO})`, aspectRatio: `${RATIO}` }}
      >
        <img
          src={`${import.meta.env.BASE_URL}${IMAGE.src}`}
          alt="A reader with a laptop next to a curved wall of lit bookshelves in a modern library atrium"
          className="absolute inset-0 h-full w-full select-none"
          draggable={false}
        />
        {children}
      </div>
    </div>
  )
}
