// Where each interactive book stands on the shelf in public/images/bookshelf.jpg.
// x, y: centre of the spine slot; height: spine height. All in % of the photo.
// The key is the book page's file name. A book page without an entry stays off the shelf.

export const IMAGE = { src: 'images/bookshelf.jpg', width: 2000, height: 1256 }

export interface Spot {
  x: number
  y: number
  height: number
}

export const hotspots: Record<string, Spot> = {
  scrum: { x: 11.3, y: 43.87, height: 5.57 }, // eye-level shelf, next to the reader
}

/** How the shelf at the hotspot is drawn in perspective, so the spine sits like its neighbours. */
export const SHELF = {
  slope: 10.5, // degrees the book tops and bottoms slope down to the right
  stretch: 1.85, // the spine is widened to fill the slot of the book it replaces
  hitWidth: 1.5, // % of the photo width: hover target, wider than the thin spine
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
