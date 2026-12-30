# DYMO site SEO maintenance

Site: https://abdulrehmansqae.github.io/dymo-label-xml-viewer/ (5 pages: home, dymo-to-pdf, dymo-to-png, open-label-file, dymo-label-editor)
Analytics: GA4 G-KWSRDX33YZ. Search Console property is the URL-prefix property above (Social Boost account).

## Rules applied (2026-12-30)
- Title 60 chars or less, meta description 145 chars or less, hook first, no keyword stuffing.
- Short intent intro under each H1; FAQ answers direct, matching FAQPage schema word for word.
- WebApplication + FAQPage + HowTo schema on every page; author named.
- Internal cluster: every page footer links to the other four tools; sitemap lists all 5 URLs.
- One external authority link (Wikipedia DYMO) with rel="nofollow noopener".
- Images: descriptive file name, alt, title, width/height, lazy loading; OG image 1200x630 with og:image:alt.
- Competitor-gap content is factual only: no upload, no watermark, edit before export, true-size PDF, .dymo + .label support, honest warnings. No paid or spam backlinks, no fake claims.
- After any new page: add internal links first, deploy, live-test the URL in Search Console, then request indexing.

## Every 3 weeks: Search Console query mining
1. Search Console > Performance > Search results. Date range: last 28 days, compare with previous period.
2. Queries tab. Use the filter: Query > Custom (regex) > Matches regex.
3. Run these regex groups one at a time and note impressions, clicks, CTR, position:
   - Intent: `pdf|png|image|convert`
   - Open/view: `open|view|viewer|without|online`
   - Edit: `edit|editor|change|barcode`
   - File types: `\.label|\.dymo|xml|desktop ?label|diecut`
   - Questions: `how|what|can i|why`
   - Brand/competitor: `dymo connect|labelwriter|labelary|zpl`
4. For queries with impressions but low CTR: check the ranking page title/meta still matches that intent; rewrite within the 60/145 limits only if the query proves a mismatch.
5. For question queries not answered on the page: add one direct FAQ answer and mirror it in FAQPage schema the same day.
6. For queries ranking on the wrong page (e.g. a PDF query landing on the editor): strengthen internal links with descriptive anchors from the ranking page to the right page; do not create a duplicate page.
7. Check Pages report for new indexed/not-indexed changes and the Sitemaps report status. The sitemap showed "Couldn't fetch" on 2026-12-30 although the file returns valid XML and live test fetch succeeded; watch whether it clears.
8. GA4: check users, top pages, and whether Search Console impressions turn into sessions. Zero is a valid result; report it plainly.
9. Log date, top 10 queries by impressions, changes made, and next check date below.

## Log
- 2026-12-30: Homepage indexed, ranking #1 for "dymo label xml viewer" in a signed-in check; 0 clicks / 0 impressions in Search Console; GA4 0 users. Four landing pages deployed, indexing requested for all four, sitemap resubmitted (still "Couldn't fetch"). SEO rules above applied same evening. Next query-mining check about 2027-01-20.
