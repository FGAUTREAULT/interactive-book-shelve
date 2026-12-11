import { BOOK_3D, CAMERA, IMAGE, SHELF, type Spot } from '../data/hotspots'
import { spineWidth } from './placement'

export type Pt = [number, number]

export interface Pulled {
  /** How far the spine moves (photo px) and how much it shrinks as it comes out. */
  dx: number
  dy: number
  scale: number
  /** How much of the cover is out of the shelf, in BOOK_3D px from the spine. */
  coverOut: number
  /** Where that part of the cover shows, in photo px: spine-side top, wall-side top, wall-side bottom, spine-side bottom. */
  cover: [Pt, Pt, Pt, Pt]
}

const { cx, cy, f } = CAMERA
// Out of the shelf: horizontal and square to the wall, whose direction is ((wallVanishX - cx) / f, 0, 1).
const OUT = (() => {
  const z = (cx - CAMERA.wallVanishX) / f
  const l = Math.hypot(1, z)
  return { x: 1 / l, z: z / l }
})()

/** How far a book comes out on hover: a third of its depth, so a third of its side shows. */
export const PULL_DEPTH = BOOK_3D.coverWidth / 3

/**
 * The book at `spot` pulled `t` (0 to 1) of the way out of the shelf, in the photo's
 * perspective. The book is put back in 3D from its height on screen (BOOK_3D.height
 * book px tall), moved square to the wall, and projected again: books nearer the camera
 * come out more, and every book moves towards the horizon along the shelf's depth.
 *
 * The side that faces the camera is the one nearer the camera along the wall, left of
 * the spine in this photo: that's where the cover shows as the book comes out.
 */
export function pullOut(spot: Spot, t: number): Pulled {
  const u = (spot.x / 100) * IMAGE.width
  const v = (spot.y / 100) * IMAGE.height
  const h = (spot.height / 100) * IMAGE.height
  const half = ((spineWidth(spot.height) / 100) * IMAGE.width) / 2
  const tilt = Math.tan((spot.slope * Math.PI) / 180)

  // The spine's centre in 3D (book px), then moved out of the shelf.
  const z = (f * BOOK_3D.height) / h
  const x = ((u - cx) * z) / f
  const coverOut = Math.max(0, t) * PULL_DEPTH
  const x2 = x + coverOut * OUT.x
  const z2 = z + coverOut * OUT.z
  const y = ((v - cy) * z) / f
  const dx = cx + (f * x2) / z2 - u
  const dy = cy + (f * y) / z2 - v
  const scale = z / z2

  // The spine's near edge, as ShelfBook draws it (skewed by the shelf's slope, then
  // scaled and moved): at rest it's where the cover enters the shelf.
  const edge = (side: -1 | 1, s: number, mx: number, my: number): Pt => [
    u + mx - s * half,
    v + my + s * ((side * h) / 2 - half * tilt),
  ]
  return {
    dx,
    dy,
    scale,
    coverOut,
    cover: [edge(-1, scale, dx, dy), edge(-1, 1, 0, 0), edge(1, 1, 0, 0), edge(1, scale, dx, dy)],
  }
}

/**
 * A slot's screen box (Bookshelf's slotRect) moved and shrunk like the spine pulled out
 * by `pulled` (none: the slot itself). `scale`: screen px per photo px.
 */
export function pulledRect(slot: DOMRect, pulled: Pulled | null, scale: number) {
  if (!pulled) return slot
  const cxs = slot.x + slot.width / 2 + pulled.dx * scale
  const cys = slot.y + slot.height / 2 + pulled.dy * scale
  const w = slot.width * pulled.scale
  const h = slot.height * pulled.scale
  return new DOMRect(cxs - w / 2, cys - h / 2, w, h)
}

/** ShelfBook's slot box, in photo px: the spine's moves are given in % of it. */
export const SLOT_WIDTH = (SHELF.hitWidth / 100) * IMAGE.width
