# Oleksandra Pertseva, portfolio

The finished website. It is generated from `../portfolio-src`, so change things there and build again.

## Putting it online

On Vercel: Add New, Project, import this repository, set **Root Directory** to `portfolio` and deploy. There is no framework to choose and no build command. On any other host, upload this folder.

Once the site has its address, write it into `portfolio-src/content.toml` (`address = "https://..."`) and build again. From then on, a link shared on LinkedIn or WhatsApp shows the title card in `assets/share.png`, and search engines get a sitemap.

`.vercelignore` keeps `cv/` off the public site, because the CV contains a phone number.

## What is in here

- `index.html`, `cases/`, `404.html`: the site
- `portfolio_preview.html`: the whole site in one file, for sending by email
- `PROJECTS.md`: every project as plain text
- `assets/`: pictures, motion loops, fonts, styles and the script. Nothing is loaded from other companies and nobody is tracked.
- `cv/`: the CV as HTML and PDF
