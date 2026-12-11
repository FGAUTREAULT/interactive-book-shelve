# Interactive bookshelf

The public showcase of my continuous learning: a library photo where the books I study stand on the shelf. Hover a glowing book to see its cover, click it to open its card (category, summary, certifications, chapters and mastery).

Site: https://fgautreault.github.io/interactive-book-shelve/

Link straight to a book with `?book=<name>`, the file name of its page in `books/` or its title (case doesn't matter), e.g. https://fgautreault.github.io/interactive-book-shelve/?book=scrum. The address follows the open book, so it can be copied and shared as is.

## Content

`books/*.md` are the book pages of my learning log. They are written by a tutoring skill in a separate, private repository and copied here at the end of each learning session. Don't edit them here: the next sync overwrites them.

Books are placed on the shelf automatically (`src/lib/placement.ts`): categories, in alphabetical order, each take the next row of `SHELF_ROWS` in `src/data/hotspots.ts`, and the books of a category stand side by side on it (by title). A category too big for its row carries on on the next free one. When all rows are full, the remaining books stay off the shelf and the browser console names them: measure another stretch of shelf in the photo (both ends: spine centre and height, in % of the photo, plus the slant of the books) and add it to `SHELF_ROWS`.

## Run locally

```
npm install
npm run dev
```

Every push to `main` deploys the site with GitHub Pages (`.github/workflows/deploy.yml`).
