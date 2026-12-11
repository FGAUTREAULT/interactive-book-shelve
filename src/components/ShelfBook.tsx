import { useEffect, useRef, useState } from 'react'
import { motion, useMotionValueEvent, useSpring, useTransform } from 'framer-motion'
import { BOOK_3D, IMAGE, SHELF, SHELF_BOOK as B, type Spot } from '../data/hotspots'
import { pullOut, SLOT_WIDTH, type Pt } from '../lib/perspective'
import { quadToQuad } from '../lib/homography'
import { ART, COVER_WARP } from './HeldBook'

export type ShelfState = 'rest' | 'hover' | 'taken'

interface Props {
  spot: Spot
  title: string
  state: ShelfState
  /** Whether the books breathe their glow: only while no book is selected. */
  glowing: boolean
  /** While taken: whether the book left pulled out, so it comes back to that pose. */
  leftPulled: boolean
  /** Screen px per photo px (Bookshelf's stageScale). */
  scale: number
  /** At rest: how far out of the shelf it's nudged (0 in its slot, 1 the hover pull-out). */
  nudge: number
  onEnter: (rect: DOMRect) => void
  onLeave: () => void
  onClick: (rect: DOMRect) => void
}

const clip = (pts: number[][]) => `polygon(${pts.map(([x, y]) => `${(x / B.size) * 100}% ${(y / B.size) * 100}%`).join(', ')})`
const SPINE_CLIP = clip(B.spine)

/** The book image, mirrored so the cover is on the right, then stood upright: its spine is what shows on the shelf. */
const BOOK_ART = {
  backgroundImage: `url(${import.meta.env.BASE_URL}${B.src})`,
  backgroundSize: '100% 100%',
  transformOrigin: `${(B.spineCenter[0] / B.size) * 100}% ${(B.spineCenter[1] / B.size) * 100}%`,
  transform: `rotate(${B.spineTilt}deg) scaleX(-1)`,
}

const GLOW_LOW = 'drop-shadow(0 0 1px rgba(255,200,120,0.5)) drop-shadow(0 0 3px rgba(255,190,100,0.35))'
const GLOW_HIGH = 'drop-shadow(0 0 2px rgba(255,210,130,0.95)) drop-shadow(0 0 8px rgba(255,190,100,0.75))'
const PULL_SPRING = { stiffness: 170, damping: 24 }

/** Maps the first `width` book px of the flattened cover (from its spine edge) onto `quad`. */
const coverWarp = (width: number, quad: [Pt, Pt, Pt, Pt]) =>
  quadToQuad(
    [
      [0, 0],
      [width, 0],
      [width, BOOK_3D.height],
      [0, BOOK_3D.height],
    ],
    quad,
  )

/**
 * The ornate book standing on the shelf. Only its spine shows, cut out of the
 * image, upright, skewed to the shelf's perspective and glowing (breathing while
 * no book is selected). When taken (click or tap) it disappears from here:
 * HeldBook carries it off the shelf from this exact pose.
 *
 * On hover it stops glowing and comes a third of its depth out of the shelf, in
 * the photo's perspective (lib/perspective.ts): the spine moves square to the wall
 * and the side facing the camera shows its cover, drawn from the flattened cover
 * onto the place it takes in the photo. One spring drives both, so they stay joined.
 *
 * The hit area is a separate, fixed button so the moving book never slips out
 * from under the pointer. Hover reacts to a real mouse only: on touch screens the
 * tap plays the pull-out on its way to opening the book (App). On every screen, idle
 * books are nudged part of the way out now and then.
 */
export function ShelfBook({ spot, title, state, glowing, leftPulled, scale, nudge, onEnter, onLeave, onClick }: Props) {
  // Slot box in photo pixels, then the book image box positioned inside it so
  // that the spine's centre sits on the slot's centre and its length fills the slot.
  const slotW = SLOT_WIDTH
  const slotH = (spot.height / 100) * IMAGE.height
  const s = slotH / B.spineLength
  const [cx, cy] = B.spineCenter
  const imageBox = {
    left: `${((slotW / 2 - cx * s) / slotW) * 100}%`,
    top: `${((slotH / 2 - cy * s) / slotH) * 100}%`,
    width: `${((B.size * s) / slotW) * 100}%`,
    height: `${((B.size * s) / slotH) * 100}%`,
  }
  // The spine's slot, centred on the spot (Bookshelf's slotRect mirrors it).
  const slot = {
    left: `${spot.x - SHELF.hitWidth / 2}%`,
    top: `${spot.y - spot.height / 2}%`,
    width: `${SHELF.hitWidth}%`,
    height: `${spot.height}%`,
  }
  // The hover target: the slot, cut where it would overlap a neighbour's.
  const hit = { ...slot, left: `${spot.hitLeft}%`, width: `${spot.hitRight - spot.hitLeft}%` }
  const hover = state === 'hover'
  const breathing = glowing && state === 'rest'

  // How far out of the shelf the book is: 0 in its slot, 1 pulled out on hover.
  const pull = useSpring(0, PULL_SPRING)
  // HeldBook takes the book from where it is and brings it back there: when the book is
  // back, it reappears in that pose (pulled out or not), then follows the hover again.
  const away = useRef({ taken: state === 'taken', pulled: leftPulled })
  useEffect(() => {
    if (state === 'taken') away.current = { taken: true, pulled: leftPulled }
  }, [state, leftPulled])
  useEffect(() => {
    if (state === 'taken') return
    if (away.current.taken) {
      pull.jump(away.current.pulled ? 1 : 0)
      away.current.taken = false
    }
    pull.set(hover ? 1 : nudge)
  }, [state, hover, nudge, pull])
  const pose = useTransform(pull, (t) => pullOut(spot, t))
  const x = useTransform(pose, (p) => `${(p.dx / slotW) * 100}%`)
  const y = useTransform(pose, (p) => `${(p.dy / slotH) * 100}%`)
  const size = useTransform(pose, (p) => p.scale)
  const coverWidth = useTransform(pose, (p) => Math.max(p.coverOut, 0.5))
  const coverWarpNow = useTransform(pose, (p) => coverWarp(Math.max(p.coverOut, 0.5), p.cover))
  // The cover is only drawn while the book is out at all.
  const [out, setOut] = useState(false)
  useMotionValueEvent(pull, 'change', (t) => setOut(t > 0.005))

  return (
    <>
      <motion.div
        className="pointer-events-none absolute"
        style={{ ...slot, skewY: spot.slope, x, y, scale: size }}
        animate={{ opacity: state === 'taken' ? 0 : 1 }}
        transition={{ duration: 0 }}
      >
        {/* Widened to fill the slot of the book it replaces; the shelf skew is on the parent. */}
        <div className="absolute inset-0" style={{ transform: `scaleX(${SHELF.stretch})` }}>
          {/* The spine with a soft glow, unlit while hovered. */}
          <div className="absolute inset-0" style={{ filter: hover ? 'none' : GLOW_LOW }}>
            <div className="absolute" style={{ ...imageBox, ...BOOK_ART, clipPath: SPINE_CLIP }} />
          </div>
          {/* A strong glow on top, breathing while no book is selected. */}
          <div
            className={`absolute inset-0 ${breathing ? 'glow-pulse' : ''}`}
            style={{ filter: GLOW_HIGH, opacity: breathing ? undefined : 0 }}
          >
            <div className="absolute" style={{ ...imageBox, ...BOOK_ART, clipPath: SPINE_CLIP }} />
          </div>
        </div>
      </motion.div>

      {/* The part of the cover out of the shelf, in photo px, scaled to the stage. */}
      {out && state !== 'taken' && (
        <div
          className="pointer-events-none absolute left-0 top-0"
          style={{ width: IMAGE.width, height: IMAGE.height, transform: `scale(${scale})`, transformOrigin: '0 0' }}
        >
          <motion.div
            className="absolute left-0 top-0 overflow-hidden"
            style={{ width: coverWidth, height: BOOK_3D.height, transformOrigin: '0 0', transform: coverWarpNow }}
          >
            <div
              className="absolute left-0 top-0"
              style={{
                width: B.size,
                height: B.size,
                backgroundImage: ART,
                backgroundSize: '100% 100%',
                transformOrigin: '0 0',
                transform: COVER_WARP,
              }}
            />
          </motion.div>
        </div>
      )}

      <button
        type="button"
        aria-label={`Open ${title}`}
        className="absolute cursor-pointer outline-none"
        style={hit}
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
