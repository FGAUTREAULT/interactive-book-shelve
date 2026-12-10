import type { ReactNode } from 'react'
import { IMAGE } from '../data/hotspots'

const RATIO = IMAGE.width / IMAGE.height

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
