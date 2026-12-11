// The shelves of public/images/bookshelf.jpg that books can stand on.
// Books are placed automatically (src/lib/placement.ts): each category gets the next row
// of SHELF_ROWS, and its books stand side by side from the row's left end.

export const IMAGE = { src: 'images/bookshelf.jpg', width: 2000, height: 1256 }

/** A point on a row, in % of the photo: centre of a spine there, and the spine's height. */
export interface RowPoint {
  x: number
  y: number
  height: number
}

/**
 * A stretch of shelf with room for books, measured in the photo. Between its two ends the
 * spine's centre and height are interpolated, so books get smaller as the wall goes away.
 * slope: degrees the book tops and bottoms slope down to the right (negative: up).
 */
export interface ShelfRow {
  from: RowPoint
  to: RowPoint
  slope: number
}

/**
 * In the order categories take them: consecutive rows are on different shelves, so two
 * categories never stand together. Only the left part of the wall: on a phone held upright
 * just the left ~29% of the photo is on screen, and the reader hides the rest of the low rows.
 */
export const SHELF_ROWS: ShelfRow[] = [
  // Eye level, next to the reader. Starts where Scrum was placed by hand.
  { from: { x: 11.3, y: 43.87, height: 5.57 }, to: { x: 18.5, y: 45.4, height: 4.8 }, slope: 10.5 },
  // One shelf down, from the left edge.
  { from: { x: 4, y: 54.6, height: 6 }, to: { x: 22, y: 54.2, height: 4.6 }, slope: -2 },
  // One shelf up from eye level.
  { from: { x: 12.5, y: 35.4, height: 6 }, to: { x: 18.5, y: 36.4, height: 5.6 }, slope: 10.5 },
]

/**
 * The camera that took the photo, in photo px, estimated from its vanishing lines: the
 * shelf boards above and below eye level meet on the horizon around (710-1140, 686) as
 * the wall curves. Used to pull a book out of the shelf in the photo's perspective.
 * cx, cy: centre of the view, on the horizon. f: focal length. wallVanishX: where the
 * shelves' horizontal lines meet on the horizon (the wall's direction).
 */
export const CAMERA = { cx: 1000, cy: 686, f: 1600, wallVanishX: 900 }

/** Where a book stands: centre and height of its spine (in % of the photo), and its row's slope. */
export interface Spot extends RowPoint {
  slope: number
  /** Hover target, in % of the photo width: SHELF.hitWidth wide, cut at the midpoint with a neighbour. */
  hitLeft: number
  hitRight: number
}

/** How a spine is drawn on the shelf, so it sits like its neighbours. */
export const SHELF = {
  stretch: 1.85, // the spine is widened to fill the slot of the book it replaces
  hitWidth: 1.5, // % of the photo width: hover target, wider than the thin spine
  gap: 1.1, // distance between two books of a row, in spine widths
}

/** The ornate book (2000 x 2000, transparent background). Pixel coordinates in that image. */
export const SHELF_BOOK = {
  src: 'images/book-shelf.webp',
  size: 2000,
  spineCenter: [1375, 1036],
  spineLength: 1850,
  spineTilt: 12.5, // degrees the spine leans right in the image
  spineHalfWidth: 106, // from the spine's centre line to its joint with the cover, once upright
  spine: [[1458, 118], [1458, 118], [1600, 135], [1668, 205], [1300, 1890], [1250, 1915], [1075, 1930], [1075, 1930]],
}

/**
 * The same book once taken off the shelf, drawn as a 3D box (in px, before scaling).
 * Its cover and spine are cut out of the photo and flattened, as if seen face-on.
 * Corners are in book-shelf.webp px, in the order they appear face-on:
 * top-left, top-right, bottom-right, bottom-left.
 */
export const BOOK_3D = {
  height: 600,
  coverWidth: 432, // the cover's true proportions, once flattened
  depth: 78, // spine width
  cover: [[1470, 120], [770, 204], [406, 1617], [1072, 1902]] as const, // spine edge on the left
  spine: [[1668, 200], [1470, 120], [1072, 1902], [1297, 1880]] as const, // cover edge on the right
}
