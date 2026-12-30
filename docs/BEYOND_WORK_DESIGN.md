# Beyond Work — media log design spec

The permanent structure for games / anime / manga detail pages. Modeled 1:1 on
Gazi-V2's hardware project logs (`ProjectLog.jsx`). **Do not redesign — add
entries that follow this spec.**

## Where things live

| Thing | File |
|---|---|
| All log content | `src/data/mediaLogs.js` |
| The renderer | `src/components/MediaDetail.jsx` |
| Chip linking | `src/components/Interests.jsx` (auto: any title present in `mediaLogs[category]` becomes clickable) |
| Styles | `src/index.css` → "Media log" block |
| Images | `public/media/<category>/<slug>/` — see convention below |

### Image convention (per Detroit reference)
- `cover.jpg` — portrait box-art. Shown as the **poster in the games grid**. (`Interests.jsx` builds this path from the slug; no data field needed.)
- `hero.jpg` — landscape banner at the top of the log page. Set the entry's
  `image:` field to `/media/<cat>/<slug>/hero.jpg`.
- `1.jpg`, `2.jpg`, … — inline screenshots placed inside sections via
  `{ type: "image", value: img(cat, slug, N) }`, woven between text beats by theme.
- Any missing file renders as a placeholder ("cover coming soon" / "image coming soon").

URL: `#log/<slug>` (hash-routed, linkable, back-button works, Esc closes).

## Entry schema (her log format, exactly)

```js
"Exact Title As In interests.<category>": {
  slug: "kebab-slug",
  date: "first played 2021",        // her `date` line; free text
  description: "One plain sentence under the title.",
  image: "/media/games/<slug>/cover.jpg",   // hero; 404 → placeholder box
  logs: [
    {
      title: "0. lowercase numbered title",
      content: [
        { type: "text", value: "A paragraph." },
        { type: "image", value: "/media/games/<slug>/1.jpg" },
        { type: "list", title: "optional heading:", items: ["a", "b"] },
        { type: "tip", value: "One highlighted piece of advice." },
      ],
    },
  ],
}
```

Missing images render as a dashed "image coming soon" placeholder — commit
text first, drop images in later, nothing breaks.

## Page anatomy (top to bottom)

1. back button → `#beyond-work`
2. `/ game log` (or `/ anime log`, `/ manga log`) section header
3. Title (big, NTR bold)
4. date line (small, slate)
5. description (one sentence, larger slate)
6. hero image
7. numbered sections: h2 title + content blocks
8. That's it. No ratings, no likes/dislikes columns, no verdict box — her logs
   never editorialize in sidebars; opinions live inside the prose.

## Writing rules (GOLD STANDARD: the Expedition 33 log, written by Raj)

- **One-line-beat rhythm.** Short paragraphs, often a single sentence, each its
  own `text` block. Let key lines stand completely alone for weight.
- Plain declarative sentences. Concrete over clever.
- First person, reflective. An arc, not a review: expectation → the world →
  the turn → the moment that hit → what it left behind.
- One honest confession per log ("Here is the honest part…").
- **No tip boxes.** Advice dissolves into the prose (e.g. "Go in blind. I mean
  it."). The `tip` block type still exists in the renderer but is unused here.
- Lists only when genuinely enumerable; prefer beats.
- Close on a reflective line, not a verdict ("And somehow, they did.").
- Title Case, numbered section headings.

## Section title conventions (Title Case, numbered)

- Games: `0. Where It Started` → the world / the mechanic → a specific moment →
  `N. What It Left Behind` (adapt titles to the specific game, keep the arc).
- Anime/manga: same arc — `0. Where It Started` → what it's really about →
  `N. What It Left Behind`.

## Adding a new entry (checklist)

1. Add the title to `interests.<category>` in `content.js`.
2. Add the entry to `mediaLogs.<category>` in `mediaLogs.js` (schema above).
3. Optionally create `public/media/<category>/<slug>/` and drop images.
4. Done. The chip auto-links; the page auto-renders.
