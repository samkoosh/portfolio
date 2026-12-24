# samkushell site

Sam Kushell's personal site.

- `/` the landing page: the Vitruvian figure, centred, with links to About, Career and Projects on the right. Click the circle to cycle the figure: the man, SAM spelled with its parts, then the laundry.
- `/about`, `/career`, `/projects`: not separate pages. They are the landing page in another state: the figure's parts glide into a new arrangement for each (`src/layouts.js`) and the section's text (in `index.html`) fades in below. Vercel rewrites these paths to `index.html`.
- `/timeline` (cut for now: kept in the repo but not built or linked): a Bauhaus Vitruvian figure of Sam. Drag the year slider (or press play) and the figure ages from a baby to now. Click a body part to see that slice of the story: brain (what I know), hands (what I made), legs (what my body did), heart (people and parties), core (where I worked).
- `/plain` the plain version: static HTML with no JavaScript, written for people in a hurry and for search and answer engines (it carries schema.org Person data).

## Editing

Everything on the timeline comes from `src/data/timeline.yaml`. Add or change an entry there and the figure, slider ticks and cards update. Field notes are at the top of that file.

- `status: guess` shows a pink `?` on the card until Sam confirms it.
- `status: private` keeps an entry off the site.
- A blurb starting with `TODO(Sam)` shows as "Sam to write".
- `person.born` is still a placeholder (the page assumes 1998 until it's set).

The plain page is hand-written in `plain.html` and only lists confirmed facts.

## Running

```sh
npm install
npm run dev      # local preview at http://localhost:5173
npm run build    # static output in dist/
npm run dev:public   # the public version (what samkushell.com shows)
```

## Two sites

- **samkushell.com** is built from `main` and is public. It hides what isn't ready yet: no image placeholders on Career, and Projects says it's under construction (`__PUBLIC__` in the code).
- **preview.samkushell.com** is built from the `preview` branch: the whole site, behind the password (`functions/_middleware.js`).

New work goes to `preview` first; promote it with a pull request from `preview` into `main`.

Plain Vite, no framework. Deploys to Vercel or Netlify as a static site with zero config (`vercel.json` turns on clean URLs so `/plain` works).

## Speed

- **3D**: `src/figure3d.js` draws the man with a few small shaders of its own (`src/gl.js`) instead of a 3D library. Everything that moves shares one clock (`src/frame.js`), so the picture is drawn once a frame, and nothing runs on pages where nothing moves.
- **Pictures**: put the original in `public/projects/` as always. The build makes smaller WebP copies in a few widths and the browser picks one (`vite.config.js`).
- **Data**: the YAML files are turned into plain data at build time.
- **Fonts**: served from `src/fonts/`, not Google Fonts.
- **Caching**: files in `/assets/` have a fingerprint in their name and are kept by browsers for good (`public/_headers`).

## Analytics

Set up like HabiTap's:

- **Visits**: Cloudflare Web Analytics (no cookies), switched on for the Pages project in the Cloudflare dashboard.
- **Events**: `src/track.js` sends small anonymous events with `navigator.sendBeacon` to `/e` (`functions/e.js`, `server/events.js`), which keeps them in the D1 database `samkushell-events` (bound to the Pages project as `DB`; schema in `server/schema.sql`). Events: `visit` (one per page load, for new vs returning), `view` (every page shown), `outbound` (links that leave the site), `spin` (the 3D man's tricks), `tap` (the circle cycling man, SAM, laundry). Only samkushell.com counts; the preview and localhost send nothing.
- **Stats page**: `/stats`, private. Set the `STATS_KEY` secret on the Pages project (Production), open `/stats?key=<STATS_KEY>` once, and a cookie keeps you signed in for a year.
