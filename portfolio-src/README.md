# How the portfolio is made

All words, links and the order of the projects are in `content.toml`. After a change, run:

    python3 build.py

It needs Python 3.11 or newer and nothing else. It writes the site, the one-file version and `PROJECTS.md` into `../portfolio`. To look at the result, run `python3 -m http.server -d ../portfolio` and open `localhost:8000`.

- **Text:** edit it in `content.toml`. `<i>` marks the title of a work, `<u>` the underline that draws itself.
- **Order:** move a whole `[[project]]` block. Numbers, plate numbers and next/previous follow.
- **Pictures:** put a WebP into `../portfolio/assets/img/`, add a line for it under `plates` in the project, run `python3 small_pictures.py` (the versions phones load; this one needs Pillow, `pip install pillow`), then build.
- **Headlines:** `metrics.json` holds the width of every letter, which is how each title spans the page exactly. It covers all Western European letters.
- **Opening:** the name starts in Ukrainian and turns over into English once per visit. Empty `name_native` to switch that off.

## Decisions to keep

- Fraunces and Inter. Black, white and greys, no accent colour, no monogram.
- No pictures on the home page.
- Galleries swipe and have no frames. A caption is exactly as wide as its picture.
- Two vertical lines on every page: the left margin and the second column. Text starts on one of them.
- The end of a page has "Let's work together", Email me and LinkedIn, and nothing below.
- Karaoke for a Good Cause is case 01, without a "latest" label.
- British spelling. The copy is Oleksandra's: do not rewrite it unasked.
