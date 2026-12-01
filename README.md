# leadfuse.co

Marketing site for LEADFUSE, served by GitHub Pages from the `main` branch (custom domain in `CNAME`).

- `index.html` = Home, `about/`, `privacy/`, `terms/`. Pages are Claude Design exports. `apply/` is the application funnel for everything that is not a Meta ad (see below).
- `SiteNav.dc.html` / `SiteFooter.dc.html` are shared components; `_ds/` is the LEADFUSE design system (`.nojekyll` keeps GitHub from hiding it); `vendor/` self-hosts React and Babel.
- Nav links for pages not yet exported (Services, Results) point to `#`. Careers points to `/careers/`, Resources (nav and footer) to `/resources/`.
- `sitemap.xml` lists the public pages for Google (robots.txt points at it). Add a line there for every new public page.
- "Book my call" on the home page, About page and nav goes to https://leadfuse.co/apply/ (never apply.leadfuse.co, which is Meta ads only). Any utm_*, fbclid and formsource on the current URL is forwarded onto that link.

Push to `main` = live in about a minute.

## /resources: free resources

leadfuse.co/resources/ lists the free tools: the capacity calculator (/calculator/) and the Automotive Scaling Roadmap
(roadmap.leadfuse.co/site). Add a card there for each new free tool.

## /calculator: the public capacity calculator

leadfuse.co/calculator/ is a free, ungated lead magnet: five numbers (last month's revenue, techs, days open a week, hours a
day, average job price) plus hours per job (default 3) and the target (default 80%) give the ceiling, the target, and what
the business leaves on the table every month and every year. The math lives in `calculator/capacity.js` and is the same as
the capacity tracker on the client dashboard in LEADFUSE OS: change one, change both. `node calculator/capacity.js` checks the
worked example ($50,000 ceiling, $40,000 at 80%). The one button goes to `/apply/?utm_content=capacity-calculator`, so
applications from it show up as utm_source website + utm_content capacity-calculator. The page loads test-mode.js,
attribution.js and meta-pixel.js like every other page (PageView only). For search: canonical, Open Graph, and three JSON-LD
blocks (WebApplication, FAQPage, BreadcrumbList); the FAQ answers on the page and in the FAQPage block must match word for word.

## /apply: the application for everything that is not an ad

apply.leadfuse.co (the VSL funnel, repo client-leadfuse-funnel) is for Meta ads only. Every other place a LEADFUSE
application link gets posted uses a source link on this site, one folder per source, all the same page:

| Link | Posted where | utm_source |
|---|---|---|
| leadfuse.co/apply | this site | website |
| leadfuse.co/apply/sebas | @sebassmfonseca DMs | dm_personal |
| leadfuse.co/apply/leadfuse | @leadfuse DMs | dm_business |
| leadfuse.co/apply/bio-smf | @sebassmfonseca bio | bio_personal |
| leadfuse.co/apply/bio-lf | @leadfuse bio | bio_business |
| leadfuse.co/apply/linkedin | LinkedIn | linkedin |
| leadfuse.co/apply/free | LEADFUSE Training Material (free Skool room) | skool_free |
| leadfuse.co/apply/skool | Skool anywhere else | skool |
| leadfuse.co/apply/vip | LEADFUSE VIP (paid room) | skool_vip |
| leadfuse.co/apply/yt | YouTube | youtube |
| leadfuse.co/apply/email | emails from the App | email |

utm_source follows the naming already on our bio links (bio_business, bio_personal). formsource = the folder name. utm_campaign =
apply. Any utm_* on a link's URL (`?utm_campaign=black-friday`) overrides the page's own tags for that click.

How it works: `apply/_src/sources.json` lists the sources; `apply/_src/build.py` writes `apply/index.html` and
`apply/<slug>/index.html` from `apply/_src/template.html`. Each page is the full application form and nothing else: the
Typeform D8gcUEt2 filling the screen. D8gcUEt2 is the site's copy of the ads form xPLSrpmn (same questions, scoring and
App webhook; `funnel-forms/typeform_site_copy.py` re-syncs it after any scoring change) whose endings redirect to
`leadfuse.co/apply/book/` and `leadfuse.co/apply/not-ready/`, so nobody who starts on leadfuse.co ever touches
apply.leadfuse.co. The only difference between the source pages is the hidden fields handed to the form: `formsource` and
`utm_source` = the place in our bio-link naming (see the table), `utm_medium` = dm / bio / skool / youtube / email / website, `utm_campaign` = apply; tags on the link's URL win. The three
pages after the form are copies of the ads funnel's pages made by `apply/_src/port.py` (booking -> `apply/book`,
book-red -> `apply/not-ready`, confirmation -> `apply/confirmation`), so both funnels always look the same: when those pages
change in client-leadfuse-funnel, re-run port.py here. The booking page only opens with `?email=` on the URL (a fresh
Typeform redirect); anything else is sent back to /apply. `/apply/book-red/` forwards to `/apply/not-ready/`. `robots.txt`
keeps search engines off book, not-ready and confirmation, and every /apply page is noindex.
**Our own application form (Nov 2026, ships OFF):** every /apply page can show our own one-question-per-screen form
(`/apply-form.js`, copied from client-leadfuse-funnel by port.py) instead of D8gcUEt2. The switch is `/apply-config.js`
(this site's own copy): `DEFAULT_FORM` 'typeform' (as shipped) or 'own', plus the App webhook URL; `?form=own` /
`?form=typeform` on a link picks one for that tab. It posts the shared lead_* fields with `lead_funnel` = "Apply (organic link)"
and `source` = the slug, then goes to /apply/book/ or /apply/not-ready/. Full notes: APPLY-FORM.md in client-leadfuse-funnel.
Old links bio-leadfuse and bio-sebas forward to bio-lf and bio-smf (`aliases` in sources.json). To add a source: add a row to sources.json, run build.py, commit. Never rename a slug that has been posted somewhere.

## /careers: the careers page and LEADFUSE's own application form

`careers/index.html` is the careers page (hero, how we hire, role cards, FAQ). `careers/apply/` is the application:
our own one-question-per-screen form (`careers/apply/form.js`), no Typeform. Plain static pages, no build step.

- **Open or close a seat:** edit `LF_ROLE_STATUS` at the top of `careers/roles.js` (`"open"` = Open now, `"pool"` =
  Talent pool), commit, push. The cards, their order (open seats first) and the form's "Open now" tags follow. The rest of
  that file is each role's card copy, Loom questions and proof question. Never rename a slug that has been posted.
- **Where applications go:** `careers/config.js`, `window.LF_CAREERS.webhookUrl` = the LEADFUSE App inbound webhook URL.
  Empty = the form shows the thank-you screen but sends nothing (the browser console says so), which keeps previews clean.
- **What it sends:** one flat JSON object (strings): role, role_label, full_name, first_name, last_name, email, phone,
  location, english, experience, last_role, proof, why, besides_money, loom_url, resume_url, heard, days, hours,
  source (`careers_page`), page_url, submitted_at, utm_source, utm_medium, utm_campaign, utm_content, utm_term, plus
  `tags` = `["talent | applicant", "talent | <role slug>"]`. Job-board links can carry utm_* (`/careers/?utm_source=onlinejobs`);
  the careers page hands them to the form.
- **Link a role directly:** `leadfuse.co/careers/apply/?role=phone-setter` (slugs: phone-setter, dm-setter, closer,
  video-editor, media-buyer, ghl-specialist, other).
- No Meta pixel and no attribution relay on these pages, and no link into /apply: job applicants must never count as sales leads.
- Spam guard: a hidden field bots fill, and a form finished in under 20 seconds is dropped. Answers stay in the tab
  (sessionStorage) while someone fills the form and are cleared when they submit.
