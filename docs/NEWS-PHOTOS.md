# News photographs and rights records

The frontend uses the reviewed local library in `frontend/lib/news-photos.json`. Each entry records the photographer, Commons file page, reviewed page revision, license URL, review date, original download URL, transformations, actual pixel dimensions and SHA-256 digests for both local image sizes.

The current collection contains five CC0 photographs and one CC BY-SA 4.0 photograph of Ujjayanta Palace. The medical image with prominent product packaging was excluded from public assets in favour of a CC0 stethoscope photograph. Image licenses were checked on the individual file pages; the site's general metadata license is not treated as an image license.

## Matching changing stories

The homepage Top stories sidebar always uses text, including when a matching photo exists. The lead story shows an image only when a validated publisher photograph is stored for that story; illustrative library photos never replace the text-only lead. Additional homepage cards use a stored publisher photo when available, then fall back to a labelled illustrative match. The news archive and article pages show a stored publisher photo, otherwise a matching illustration or a neutral placeholder.

`getNewsPhoto` evaluates the current English/Bengali headline and category every render. It matches named subjects first, then supported topics. Ujjayanta Palace is only selected when named in the headline, bamboo only when mentioned, and English terms use word boundaries so “training” and “brain” cannot accidentally select a rain photo. Health, education and technology have clearly labelled topic illustrations. Other headlines get a neutral placeholder when no relevant licensed match exists.

All library photographs are labelled **Illustrative photo**. They must not be presented as photographs of a specific reported event.

## Publisher photographs

Publisher featured images are now supported as a separate, explicitly stored tier. The ingestion pipeline and admin backfill read page metadata (`og:image`, `twitter:image`, `link rel=image_src`, JSON-LD), fetch the image through the bounded robots/SSRF-aware `Fetcher` (5 MB limit), validate real bytes and dimensions with Pillow (min 64×64, max 30 MP), and store them in the separate `news_images` table; list APIs never load image blobs. The `News` row keeps the publisher `image_url`, `image_source`, `image_alt_text`, `image_credit`, `image_status` (`missing` / `stored` / `failed` / `unavailable`) and `image_permission_status` (`publisher_image_stored` / `publisher_image_unavailable` / `not_requested`). Unvalidated raw `image_url` metadata is never hotlinked or displayed.

Validated stored images are served from `/api/news/{slug}/image` (with ETag/cache headers) and proxied to the browser at `/api/news-image/{slug}`. A publisher-photo figure is labelled **Publisher photo** / **প্রকাশকের ছবি**, credits the publisher (`image_credit` / publisher), and links to the original report. If the stored image fails to load, the component falls back to the reviewed illustrative library where allowed or the neutral unavailable state; the homepage lead simply omits the image.

Publisher images are stored with source attribution but remain the publisher's copyrighted material; reuse concerns should be directed through the editorial policy contact. Do not present a publisher or illustrative photograph as independent evidence of an event.

## Attribution and delivery

Photo captions link to `/photo-credits`, which names each photographer and provides the original file page, the reviewed revision, the license and modification notice. The locally served Ujjayanta preview and displayed crops retain **CC BY-SA 4.0**. The credits page is linked from the footer and homepage. Each image has a smaller local thumbnail, and responsive image hints avoid sending the large preview to sidebar thumbnails. No runtime image search or third-party image request is needed for visitors.

Do not add a new image merely because it is publicly visible, appears in search results, or is on a government/publisher site. Record image-specific rights and inspect it before including it. Do not remove attribution from CC BY-SA images, imply endorsement, or describe subject illustrations as event evidence.

No implementation can guarantee that a claim will never be made. Copyright, privacy, publicity and trademark rights are distinct. CC0 itself does not warrant ownership or eliminate every other right; see the [CC0 deed](https://creativecommons.org/publicdomain/zero/1.0/). Review the [CC BY-SA 4.0 terms](https://creativecommons.org/licenses/by-sa/4.0/) when reusing the palace photo or its crops.
