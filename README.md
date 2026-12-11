# Interactive bookshelf

The public showcase of my continuous learning: a library photo where the books I study stand on the shelf. Hover a glowing book to see its cover, click it to open its card (category, summary, certifications, chapters and mastery).

Site: https://fgautreault.github.io/interactive-book-shelve/

Link straight to a book with `?book=<name>`, the file name of its page in `books/` or its title (case doesn't matter), e.g. https://fgautreault.github.io/interactive-book-shelve/?book=scrum. The address follows the open book, so it can be copied and shared as is.

## Content

`books/*.md` are the book pages of my learning log. They are written by a tutoring skill in a separate, private repository and copied here at the end of each learning session. Don't edit them here: the next sync overwrites them.

A book appears on the shelf only once it has a spot in `src/data/hotspots.ts` (its position in the photo).

## Run locally

```
npm install
npm run dev
```

Every push to `main` deploys the site with GitHub Pages (`.github/workflows/deploy.yml`).
