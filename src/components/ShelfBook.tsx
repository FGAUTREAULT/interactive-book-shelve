import { motion } from 'framer-motion'
import { IMAGE, SHELF, SHELF_BOOK as B, type Spot } from '../data/hotspots'

export type ShelfState = 'rest' | 'hover' | 'taken'

interface Props {
  spot: Spot
  title: string
  state: ShelfState
  onEnter: (rect: DOMRect) => void
  onLeave: () => void
  onClick: (rect: DOMRect) => void
}

const clip = (pts: number[][]) => `polygon(${pts.map(([x, y]) => `${(x / B.size) * 100}% ${(y / B.size) * 100}%`).join(', ')})`
const SPINE_CLIP = clip(B.spine)

/** The book image, mirrored so the cover is on the right (the side facing the viewer on this wall), then stood upright. */
const BOOK_ART = {
  backgroundImage: `url(${import.meta.env.BASE_URL}${B.src})`,
  backgroundSize: '100% 100%',
  transformOrigin: `${(B.spineCenter[0] / B.size) * 100}% ${(B.spineCenter[1] / B.size) * 100}%`,
  transform: `rotate(${B.spineTilt}deg) scaleX(-1)`,
}

const GLOW_LOW = 'drop-shadow(0 0 1px rgba(255,200,120,0.5)) drop-shadow(0 0 3px rgba(255,190,100,0.35))'
const GLOW_HIGH = 'drop-shadow(0 0 2px rgba(255,210,130,0.95)) drop-shadow(0 0 8px rgba(255,190,100,0.75))'

/**
 * The ornate book standing on the shelf. Only its spine shows, cut out of the
 * image, upright, skewed to the shelf's perspective and glowing. On hover it
 * slides a little out of the shelf. When taken (click or tap) it disappears from
 * here: HeldBook carries it off the shelf from this exact pose.
 *
 * The hit area is a separate, fixed button so the moving book never slips out
 * from under the pointer. Hover reacts to a real mouse only, so on touch screens
 * the tap alone opens the book.
 */
export function ShelfBook({ spot, title, state, onEnter, onLeave, onClick }: Props) {
  // Slot box in photo pixels, then the book image box positioned inside it so
  // that the spine's centre sits on the slot's centre and its length fills the slot.
  const slotW = (SHELF.hitWidth / 100) * IMAGE.width
  const slotH = (spot.height / 100) * IMAGE.height
  const s = slotH / B.spineLength
  const [cx, cy] = B.spineCenter
  const imageBox = {
    left: `${((slotW / 2 - cx * s) / slotW) * 100}%`,
    top: `${((slotH / 2 - cy * s) / slotH) * 100}%`,
    width: `${((B.size * s) / slotW) * 100}%`,
    height: `${((B.size * s) / slotH) * 100}%`,
  }
  const slot = {
    left: `${spot.x - SHELF.hitWidth / 2}%`,
    top: `${spot.y - spot.height / 2}%`,
    width: `${SHELF.hitWidth}%`,
    height: `${spot.height}%`,
  }

  return (
    <>
      <motion.div
        className="pointer-events-none absolute"
        style={{ ...slot, skewY: SHELF.slope }}
        animate={state}
        variants={{
          rest: { x: '0%', y: '0%', scale: 1, opacity: 1 },
          hover: { x: '45%', y: '4%', scale: 1.12, opacity: 1 },
          taken: { x: '0%', y: '0%', scale: 1, opacity: 0, transition: { duration: 0 } },
        }}
        transition={{ type: 'spring', stiffness: 170, damping: 20 }}
      >
        {/* Widened to fill the slot of the book it replaces; the shelf skew is on the parent. */}
        <motion.div
          className="absolute inset-0"
          style={{ scaleX: SHELF.stretch }}
          animate={{ filter: state === 'rest' ? [GLOW_LOW, GLOW_HIGH, GLOW_LOW] : GLOW_HIGH }}
          transition={state === 'rest' ? { duration: 2.6, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.3 }}
        >
          <div className="absolute" style={{ ...imageBox, ...BOOK_ART, clipPath: SPINE_CLIP }} />
        </motion.div>
      </motion.div>

      <button
        type="button"
        aria-label={`Open ${title}`}
        className="absolute cursor-pointer outline-none"
        style={slot}
        onPointerEnter={(e) => e.pointerType === 'mouse' && onEnter(e.currentTarget.getBoundingClientRect())}
        onPointerLeave={(e) => e.pointerType === 'mouse' && onLeave()}
        onFocus={(e) => e.currentTarget.matches(':focus-visible') && onEnter(e.currentTarget.getBoundingClientRect())}
        onBlur={onLeave}
        onClick={(e) => {
          e.stopPropagation()
          onClick(e.currentTarget.getBoundingClientRect())
        }}
      />
    </>
  )
}
