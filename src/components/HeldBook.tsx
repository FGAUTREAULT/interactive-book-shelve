import { useState, type ReactNode } from 'react'
import { motion, type HTMLMotionProps } from 'framer-motion'
import { BOOK_3D as B, SHELF, SHELF_BOOK } from '../data/hotspots'
import { quadToQuad } from '../lib/homography'
import { useWindowSize } from '../lib/useWindowSize'

export interface CardBox {
  left: number
  top: number
  height: number
}

interface Props {
  /** Screen box of the book's slot on the shelf: where it comes from and goes back to. */
  from: DOMRect
  category: string
  title: string
  /** preview: cover facing the visitor. open: spine standing as the card's side. */
  stage: 'preview' | 'open'
  /** Where the card sits once known; the book is sized and placed against it. */
  card: CardBox | null
  onEnter: () => void
  onLeave: () => void
  onClick: () => void
}

const ART = `url(${import.meta.env.BASE_URL}${SHELF_BOOK.src})`
const box = (w: number, h: number) => [[0, 0], [w, 0], [w, h], [0, h]] as const
const COVER_WARP = quadToQuad(B.cover, box(B.coverWidth, B.height))
const SPINE_WARP = quadToQuad(B.spine, box(B.depth, B.height))
// On the shelf the spine is widened exactly like ShelfBook's, so the hand-over is seamless.
const SHELF_STRETCH = (((2 * SHELF_BOOK.spineHalfWidth) / SHELF_BOOK.spineLength) * SHELF.stretch) / (B.depth / B.height)
const PERSPECTIVE = 1800
const SHADOW = 'drop-shadow(-10px 16px 18px rgba(0,0,0,0.6))'

// Seconds. Shared with BookPanel so the card appears as the book turns to its spine.
export const TIMING = {
  open: 1.3, // slide to the card and grow, then turn to the spine
  fadeDelay: 0.9, // card in
  fade: 0.45,
  closeFade: 0.35, // card out
  close: 1.25, // turn back to the cover, then back to the shelf
}
const OPEN_TIMES = [0, 0.55, 1] // the turn starts after the slide
const CLOSE_TIMES = [0, 0.36, 1] // the trip home starts after the turn back

/** Width of the spine once it stands against a card of this height. */
export function spineWidthFor(cardHeight: number) {
  return (cardHeight * B.depth) / B.height
}

/** A face of the book: the photo, warped so that face is seen straight on. */
function Face({ warp, width, style, children, ...rest }: { warp: string; width: number; children?: ReactNode } & Omit<HTMLMotionProps<'div'>, 'children'>) {
  return (
    <motion.div
      className="absolute overflow-hidden"
      style={{ width, height: B.height, backfaceVisibility: 'hidden', ...style }}
      {...rest}
    >
      <div
        className="absolute left-0 top-0"
        style={{
          width: SHELF_BOOK.size,
          height: SHELF_BOOK.size,
          backgroundImage: ART,
          backgroundSize: '100% 100%',
          transformOrigin: '0 0',
          transform: warp,
        }}
      />
      {children}
    </motion.div>
  )
}

/**
 * The book taken off the shelf, as a 3D box turning on the edge between its cover
 * and its spine. It starts exactly where its spine stands on the shelf (spine
 * facing out, skewed and widened like its neighbours):
 * - preview (hover): it comes out and turns so its cover faces the visitor, flat;
 * - open (click): it slides right and grows to the card's height, then turns so
 *   only its spine faces the visitor, while the card fades in against it;
 * - leaving: it turns back to its cover (if it was open) and goes back into its slot.
 */
export function HeldBook({ from, category, title, stage, card, onEnter, onLeave, onClick }: Props) {
  const { w, h } = useWindowSize()
  // Once the open animation has played, later changes (window resize) just move the book.
  const [settled, setSettled] = useState(false)
  const open = stage === 'open'

  // Poses. x, y: the middle of the turning edge. scale: screen px per book px.
  const s0 = from.height / B.height
  const shelfSpine = B.depth * s0 * SHELF_STRETCH
  const tilt = Math.tan((SHELF.slope * Math.PI) / 180)
  const shelf = {
    x: from.left + from.width / 2 + shelfSpine / 2,
    y: from.top + from.height / 2 + (shelfSpine / 2) * tilt,
    scale: s0,
  }

  const coverRatio = B.coverWidth / B.height
  let floatH: number, floatCx: number, floatCy: number
  if (w >= 768) {
    const space = (card?.left ?? w - 32 - 420) - from.right
    floatH = Math.min(h * 0.62, (space * 0.8) / coverRatio)
    floatCx = from.right + space / 2
    floatCy = h / 2
  } else {
    floatH = h * 0.3
    floatCx = w / 2
    floatCy = h * 0.1 + floatH / 2
  }
  const float = { x: floatCx - (floatH * coverRatio) / 2, y: floatCy, scale: floatH / B.height }

  // The spine's right edge against the card's left edge (1px overlap, no seam).
  const opened = card ? { x: card.left + 1, y: card.top + card.height / 2, scale: card.height / B.height } : float

  const openRun = { duration: TIMING.open, times: OPEN_TIMES, ease: 'easeInOut' as const }
  const settle = { duration: 0.2 }
  const ease = { duration: 0.7, ease: 'easeInOut' as const }
  const backRun = (wasOpen: boolean) =>
    wasOpen ? { duration: TIMING.close, times: CLOSE_TIMES, ease: 'easeInOut' as const } : ease
  // Leaving an open book: hold still while it turns back to its cover, then go home.
  const home = (wasOpen: boolean, end: number) => (wasOpen ? [null, null, end] : end)

  const playing = open && !settled
  const hold = (v: number) => [null, v, v]
  const place = !open
    ? { x: float.x, y: float.y, skewY: 0, transition: ease }
    : playing
      ? { x: hold(opened.x), y: hold(opened.y), skewY: hold(0), transition: openRun }
      : { x: opened.x, y: opened.y, skewY: 0, transition: settle }
  const size = !open
    ? { scale: float.scale, scaleX: 1, transition: ease }
    : playing
      ? { scale: hold(opened.scale), scaleX: hold(1), transition: openRun }
      : { scale: opened.scale, scaleX: 1, transition: settle }
  const turn = !open
    ? { rotateY: 0, transition: ease }
    : playing
      ? { rotateY: [null, 0, 90], transition: openRun }
      : { rotateY: 90, transition: settle }
  const coverFade = !open
    ? { opacity: 1 }
    : playing
      ? { opacity: [null, 1, 0], transition: { ...openRun, times: [0, 0.6, 1] } }
      : { opacity: 0, transition: settle }

  return (
    // Position on screen, and the shelf's slant (applied to the book as seen, not in 3D).
    <motion.div
      className="pointer-events-none fixed left-0 top-0 z-[11] h-0 w-0"
      style={{ transformOrigin: '0 0' }}
      initial={{ x: shelf.x, y: shelf.y, skewY: SHELF.slope }}
      animate={place}
      variants={{
        back: (wasOpen: boolean) => ({
          x: home(wasOpen, shelf.x),
          y: home(wasOpen, shelf.y),
          skewY: home(wasOpen, SHELF.slope),
          transition: backRun(wasOpen),
        }),
      }}
      exit="back"
      onAnimationComplete={() => open && setSettled(true)}
    >
      {/* Size, and the widening the spine has on the shelf. */}
      <motion.div
        className="absolute left-0 top-0 h-0 w-0"
        style={{ transformOrigin: '0 0', filter: SHADOW }}
        initial={{ scale: s0, scaleX: SHELF_STRETCH }}
        animate={size}
        variants={{
          back: (wasOpen: boolean) => ({
            scale: home(wasOpen, shelf.scale),
            scaleX: home(wasOpen, SHELF_STRETCH),
            transition: backRun(wasOpen),
          }),
        }}
        exit="back"
      >
        {/* The book in 3D, turning around the edge between its cover and its spine. */}
        <motion.div
          className="absolute left-0 top-0 h-0 w-0"
          style={{ transformOrigin: '0 0', transformStyle: 'preserve-3d', transformPerspective: PERSPECTIVE }}
          initial={{ rotateY: 90 }}
          animate={turn}
          variants={{
            back: (wasOpen: boolean) => ({ rotateY: wasOpen ? [null, 0, 90] : 90, transition: backRun(wasOpen) }),
          }}
          exit="back"
        >
          <Face
            warp={COVER_WARP}
            width={B.coverWidth}
            style={{ left: 0, top: -B.height / 2 }}
            className={`absolute overflow-hidden ${open ? '' : 'pointer-events-auto cursor-pointer'}`}
            initial={{ opacity: 1 }}
            animate={coverFade}
            variants={{ back: { opacity: 1, transition: { duration: TIMING.closeFade } } }}
            exit="back"
            onPointerEnter={(e) => e.pointerType === 'mouse' && onEnter()}
            onPointerLeave={(e) => e.pointerType === 'mouse' && onLeave()}
            onClick={(e) => {
              e.stopPropagation()
              if (!open) onClick()
            }}
          >
            {/* Stamped in the cover's upper panel, above the strap. */}
            <div className="absolute flex justify-center" style={{ left: 0, right: 0, top: B.height * 0.27 }}>
              <span
                className="gold-foil text-center font-semibold uppercase leading-tight"
                style={{ width: B.coverWidth * 0.5, fontSize: 24, letterSpacing: '0.12em' }}
              >
                {category}
              </span>
            </div>
            {/* The title in the lower panel, below the strap. */}
            <div className="absolute flex justify-center" style={{ left: 0, right: 0, top: B.height * 0.6 }}>
              <span
                className="gold-foil text-center font-bold leading-none"
                style={{ width: B.coverWidth * 0.5, fontSize: 44, letterSpacing: '0.04em' }}
              >
                {title}
              </span>
            </div>
          </Face>
          <Face
            warp={SPINE_WARP}
            width={B.depth}
            style={{ left: -B.depth, top: -B.height / 2, transformOrigin: 'right center', rotateY: -90 }}
          />
        </motion.div>
      </motion.div>
    </motion.div>
  )
}
