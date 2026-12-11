import { IMAGE, SHELF, SHELF_BOOK, type ShelfRow, type Spot } from '../data/hotspots'

interface Placeable {
  slug: string
  title: string
  category: string
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Width of a spine as drawn on the shelf, in % of the photo width, for a spine this tall (% of photo height). */
export function spineWidth(height: number) {
  const px = ((height / 100) * IMAGE.height * 2 * SHELF_BOOK.spineHalfWidth * SHELF.stretch) / SHELF_BOOK.spineLength
  return (px / IMAGE.width) * 100
}

/** Every place a book can stand on this row, from its left end. */
function slotsOf(row: ShelfRow) {
  const slots: Omit<Spot, 'hitLeft' | 'hitRight'>[] = []
  const span = row.to.x - row.from.x
  let x = row.from.x
  while (x <= row.to.x + 1e-6) {
    const t = span ? (x - row.from.x) / span : 0
    const height = lerp(row.from.height, row.to.height, t)
    slots.push({ x, y: lerp(row.from.y, row.to.y, t), height, slope: row.slope })
    x += spineWidth(height) * SHELF.gap
  }
  return slots
}

/**
 * Puts every book on the shelf: categories in alphabetical order, each on the next free
 * row, its books (by title, then file name) side by side from the row's left end. A
 * category too big for its row carries on on the next free one. Books that don't fit
 * anywhere stay off the shelf.
 */
export function placeBooks(books: Placeable[], rows: ShelfRow[]): Record<string, Spot> {
  const byCategory = new Map<string, Placeable[]>()
  for (const b of books) byCategory.set(b.category, [...(byCategory.get(b.category) ?? []), b])
  const categories = [...byCategory.keys()].sort((a, b) => a.localeCompare(b))

  const spots: Record<string, Spot> = {}
  let row = 0
  for (const category of categories) {
    const queue = byCategory
      .get(category)!
      .sort((a, b) => a.title.localeCompare(b.title) || a.slug.localeCompare(b.slug))
    while (queue.length && row < rows.length) {
      const slots = slotsOf(rows[row++])
      const placed = queue.splice(0, slots.length)
      placed.forEach((b, i) => {
        const s = slots[i]
        // Hover targets don't overlap: between two neighbours, each stops at the midpoint.
        const prev = slots[i - 1]
        const next = i + 1 < placed.length ? slots[i + 1] : undefined
        spots[b.slug] = {
          ...s,
          hitLeft: Math.max(s.x - SHELF.hitWidth / 2, prev && i > 0 ? (prev.x + s.x) / 2 : -Infinity),
          hitRight: Math.min(s.x + SHELF.hitWidth / 2, next ? (s.x + next.x) / 2 : Infinity),
        }
      })
    }
    if (queue.length) {
      console.warn(`No room left on the shelf for: ${queue.map((b) => b.slug).join(', ')}`)
    }
  }
  return spots
}
