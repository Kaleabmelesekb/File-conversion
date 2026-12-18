# Pagefold

Free PDF and image tools that run **entirely in the visitor's browser**. Files are never
uploaded, so the site needs no server, no database and no account system. Hosting is free
on GitHub Pages. (Pagefold is a working name. Change it in `site.config.json`.)

## Tools (16)

| Group | Tools |
|---|---|
| Organize | Merge, Split, Remove pages, Extract pages, Organize (reorder, rotate, delete, blank pages) |
| Optimize | Compress (keep text, or turn pages into compressed pictures) |
| Convert | JPG to PDF, Scan to PDF, PDF to JPG/PNG, PDF to text |
| Edit and review | Rotate, Page numbers, Watermark, Crop, Sign, Compare |

A result can be passed straight to the next tool ("Continue with this file"), and a file
dropped on the home page is offered only the tools that fit it.

**Not built, on purpose:** Word / Excel / PowerPoint conversion, OCR, password protect and
unlock, redaction. They cannot be done well in the browser without large downloads or a
server. Add them when there is a clear way to do them honestly.

## Run it

```sh
node build.mjs                      # writes dist/ (no dependencies)
python3 -m http.server 8080 -d dist # then open http://localhost:8080
```

Browser test of every tool (needs Playwright; fixtures are in `tests/fixtures`):

```sh
node tests/e2e.mjs                  # results and screenshots go to tests/out/
```

## Publish

1. In GitHub: Settings, Pages, Source: **GitHub Actions**.
2. Push to `main`. `.github/workflows/pages.yml` builds and deploys.
3. Put the real address in `site.config.json` (`url`) so the sitemap and canonical links are right.

## Making money

The site costs almost nothing to run, so revenue is mostly traffic times a small amount
per visit. Each tool has its own page with unique text, FAQ and structured data, which is what
search engines reward. Realistic steps, in order:

1. Buy a short domain and point GitHub Pages at it. Submit `sitemap.xml` to Google Search Console.
2. Wait for traffic. Search ranking takes weeks to months. Share the tools where people ask for them.
3. Apply for Google AdSense once the site has traffic and the About and Privacy pages (included).
   Put your client id in `site.config.json` (`adsenseClient`) and add `<ins class="adsbygoogle">`
   units inside the hidden `.ad` placeholders in `build.mjs`. If you serve visitors in the EU/UK,
   add a consent banner first.
4. Add a tip link in `supportUrl` (Ko-fi, Buy Me a Coffee). Shown in the footer when set.
5. A paid tier needs a server for the heavy tools (OCR, Word conversion). Charge for those, and
   keep the browser tools free. Client-side limits alone are easy to bypass.

## Layout

```
tools.mjs            names, copy, FAQ for each tool (becomes the SEO text)
build.mjs            builds every page into dist/
site.config.json     name, address, ad id, support link
src/assets/core.js   file handling and the workspace UI shared by all tools
src/assets/tools/    the code for each tool
src/assets/vendor/   pdf-lib, PDF.js, JSZip (see THIRD_PARTY.md)
tests/               browser test and fixtures
```
