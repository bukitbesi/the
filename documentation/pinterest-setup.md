# Pinterest and social sharing setup

What the site now publishes:

- A 1200×630 Open Graph card for each of the 150 tool pages, used by Facebook, WhatsApp, X, LinkedIn, Telegram and Threads.
- A 1000×1500 pin for each page, plus 33 pins for tools still hosted on the blog.
- 16 RSS feeds, one per Pinterest board. The list is in [pinterest/feeds.md](pinterest/feeds.md).
- Bulk upload CSV files in [pinterest/](pinterest/).

## One-time setup (about 30 minutes)

You need a Pinterest business account. All of this works on desktop only.

1. **Claim the site.** Go to Settings → Claimed accounts → Websites → Claim, and enter `https://tool.thebukitbesi.com`.
   Choose "Add HTML tag" and copy the `content` value only. Paste it into `pinterestVerify` in `tools-src/site.json`,
   build and push, then click Verify on Pinterest. A DNS TXT record also works and needs no code change, but it can take
   up to 72 hours. This step is required: the RSS option does not appear without a claimed site, and every feed link
   must be on the claimed domain.
2. **Create the boards.** Create the boards named in [pinterest/feeds.md](pinterest/feeds.md).
3. **Connect the feeds.** Go to Settings → Bulk create Pins → Auto-publish, paste a feed URL and pick its board. Pins
   appear within about 24 hours, oldest first, up to 200 a day.
4. **Upload the blog tools.** See the next section.

Connecting two or three feeds a day, rather than all 16 at once, makes the account look less like a spam burst. Pinterest
publishes no rule on this, so treat it as caution rather than a requirement.

From then on, a new tool page reaches its board on its own after you push it.

## The CSV files

Pinterest's RSS check rejects links outside the claimed domain, so the 33 tools on `www.thebukitbesi.com` cannot use the
feeds. Upload them with `blog-tools.csv`.

| File | Use it for |
| --- | --- |
| `blog-tools.csv` | The 33 blog tools. Upload this one in every case. |
| `tool-pages-1.csv`, `tool-pages-2.csv` | Fallback only, if RSS will not connect. |

**Never use the RSS feeds and `tool-pages-*.csv` together.** That publishes every tool page twice.

Dates in the CSV are fixed when the file is made, and a past date fails. Before uploading, run:

```
node tools-src/pinterest-csv.mjs --start YYYY-MM-DD
```

To upload, go to Settings → Bulk create Pins → Upload .csv. Afterwards, check the row count under Scheduled Pins: one
community report describes a CSV where only the first two rows were created.

## Checking link previews

Platforms cache the old image, so a page shared before this change can keep showing the old card until it is refreshed.

| Platform | How to refresh |
| --- | --- |
| Facebook, WhatsApp, Threads | [Sharing Debugger](https://developers.facebook.com/tools/debug/): paste the URL, click Scrape Again |
| LinkedIn | [Post Inspector](https://www.linkedin.com/post-inspector/) |
| X | Post the link; X has no public refresh tool |
| Telegram | Send the URL to the `@WebpageBot` bot |

## Keeping it up to date

Windows note: `build.mjs` stops with "Missing front matter" on a checkout with CRLF line endings. Build from a clone made with
`git clone -c core.autocrlf=false`, which also keeps `docs/` identical to what CI expects.

- **New tool:** add its English slug to a board in `tools-src/social.mjs`, run `node tools-src/social-images.mjs`, then build.
- **New title or features:** run `social-images.mjs`, then build. Validation fails on a stale image.
- **Published Pins do not change.** A Pin keeps its original image. Article rich Pins do refresh their title and
  description from the page within about 24 hours.

## Sources

- [Auto-publish Pins from your RSS feed](https://help.pinterest.com/en/business/article/auto-publish-pins-from-your-rss-feed)
- [Bulk upload Pins](https://help.pinterest.com/en/business/article/bulk-upload-video-pins)
- [Claim your website](https://help.pinterest.com/en/business/article/claim-your-website)
- [Rich Pins](https://help.pinterest.com/en/business/article/rich-pins)
