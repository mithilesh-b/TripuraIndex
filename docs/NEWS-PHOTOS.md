# News photographs and rights records

The frontend uses the reviewed local library in `frontend/lib/news-photos.json`. Each entry records the photographer, Commons file page, reviewed page revision, license URL, review date, original download URL, transformations, actual pixel dimensions and SHA-256 digests for both local image sizes.

The current collection contains five CC0 photographs and one CC BY-SA 4.0 photograph of Ujjayanta Palace. The medical image with prominent product packaging was excluded from public assets in favour of a CC0 stethoscope photograph. Image licenses were checked on the individual file pages; the site's general metadata license is not treated as an image license.

## Matching changing stories

The homepage Top stories sidebar always uses text, including when a matching photo exists. The lead story and additional homepage cards omit the image area if a match is unavailable. The news archive and article pages retain their neutral placeholder.

`getNewsPhoto` evaluates the current English/Bengali headline and category every render. It matches named subjects first, then supported topics. Ujjayanta Palace is only selected when named in the headline, bamboo only when mentioned, and English terms use word boundaries so “training” and “brain” cannot accidentally select a rain photo. Health, education and technology have clearly labelled topic illustrations. Other headlines get a neutral placeholder when no relevant licensed match exists.

All library photographs are labelled **Illustrative photo**. They must not be presented as photographs of a specific reported event. A genuinely article-specific event photograph needs separately verified reuse rights and an article-specific association; the current library does not provide that for every changing news event.

Publisher `image_url` values and permission flags are ignored by the news-photo component. It cannot silently hotlink a publisher's picture or assign a random regional photograph to an unrelated story. The news feed can continue updating without making those assumptions.

## Attribution and delivery

Photo captions link to `/photo-credits`, which names each photographer and provides the original file page, the reviewed revision, the license and modification notice. The locally served Ujjayanta preview and displayed crops retain **CC BY-SA 4.0**. The credits page is linked from the footer and homepage. Each image has a smaller local thumbnail, and responsive image hints avoid sending the large preview to sidebar thumbnails. No runtime image search or third-party image request is needed for visitors.

Do not add a new image merely because it is publicly visible, appears in search results, or is on a government/publisher site. Record image-specific rights and inspect it before including it. Do not remove attribution from CC BY-SA images, imply endorsement, or describe subject illustrations as event evidence.

No implementation can guarantee that a claim will never be made. Copyright, privacy, publicity and trademark rights are distinct. CC0 itself does not warrant ownership or eliminate every other right; see the [CC0 deed](https://creativecommons.org/publicdomain/zero/1.0/). Review the [CC BY-SA 4.0 terms](https://creativecommons.org/licenses/by-sa/4.0/) when reusing the palace photo or its crops.
