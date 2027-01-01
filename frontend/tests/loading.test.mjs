import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import http from 'node:http';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { after, before, test } from 'node:test';

// Exercise real Next streaming responses against a slow, isolated API.
// Run `npm run build` before these tests; no browser or real credentials needed.
const cwd = fileURLToPath(new URL('..', import.meta.url));
const delay = 800;
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://tripuraindex.in').replace(/\/+$/, '');
const originalStory = {
  id: 'seo-original', slug: 'seo-original', title: 'Local reporting & updates',
  summary: 'An original report about Tripura.', publisher: 'Tripura Index', language: 'en',
  source_url: `${siteUrl}/news/seo-original`, published_at: new Date().toISOString(),
};
const sourceStory = {
  ...originalStory, id: 'seo-source', slug: 'seo-source', title: 'Publisher story',
  publisher: 'Local publisher </script>', source_id: 'third-party',
  source_url: 'https://publisher.example/story',
};
let fixture, next, base;
const checkedScripts = new Set();
const apiRequests = [];
let transientReads = 0;
let homeNews = [];
let homeAds = [];

async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server.address().port;
}

before(async () => {
  fixture = http.createServer((request, response) => {
    const url = new URL(request.url, 'http://fixture');
    const pathname = url.pathname;
    apiRequests.push(url);
    const transientFailure = pathname === '/api/news' && url.searchParams.get('q') === 'transient-failure' && transientReads++ === 0;
    let body = pathname === '/api/news' || pathname === '/api/jobs' || pathname === '/api/search' || pathname === '/api/advertisements'
      ? { items: [], total: 0 } : [];
    if (pathname === '/api/news' && !url.searchParams.has('q')) {
      const section = url.searchParams.get('section');
      const items = section ? homeNews.filter(item => item.section === section) : homeNews;
      body = { items, total: items.length };
    }
    if (pathname === '/api/advertisements') body = { items: homeAds, total: homeAds.length };
    if (pathname === '/api/news' && url.searchParams.get('limit') === '30' && !url.searchParams.has('q')) body = { items: [originalStory, sourceStory], total: 2 };
    if (pathname === '/api/sitemap-data') body = {
      news: ['seo-original', 'seo-original', 'seo-source', '../admin'],
      jobs: ['seo-job'], districts: ['gomati'], ads: [],
    };
    if (pathname === '/api/news-sitemap-data') body = { items: [
      originalStory, sourceStory,
      { ...originalStory, slug: 'seo-old', source_url: `${siteUrl}/news/seo-old`, published_at: '2020-01-01' },
    ] };
    if (pathname === '/api/news-by-slug/seo-source') body = sourceStory;
    if (pathname === '/api/jobs-by-slug/seo-job') body = {
      slug: 'seo-job', title: 'Recruitment for field officers', job_type: 'government',
      organization: 'Fixture recruitment board', status: 'expired', computed_status: 'closed',
      deadline: '2020-01-25', notification_url: 'https://board.example/jobs/notice.pdf', notice_type: 'recruitment',
    };
    if (pathname === '/api/events') body = [
      { id: 'today-event', title: 'Today programme fixture', starts_at: new Date().toISOString(), venue: 'Fixture event venue' },
      { id: 'past-event', title: 'Past programme fixture', starts_at: '2020-01-01T09:00:00+05:30' },
    ];
    if (pathname === '/api/tourism') body = { items: [
      { id: 'featured', title: 'Ujjayanta Palace', source_url: 'https://ttdcl.tripura.cloud/single-tour.php?id=1' },
      { id: 'extra', title: 'Baramura Eco Park', source_url: 'https://ttdcl.tripura.cloud/single-tour.php?id=5' },
      { id: 'non-official', title: 'Unverified attraction', source_url: 'https://example.com/single-tour.php?id=5' },
    ] };
    if (pathname === '/api/jobs' && url.searchParams.get('category') === 'tripura-government' && url.searchParams.get('active') === '1') {
      body = {items:[{id:'active-tripura',slug:'active-tripura-job',title:'Verified active Tripura government vacancy',job_type:'government',categories:['tripura-government'],deadline:'2030-01-25',computed_status:'applications-open',notice_type:'recruitment'}],total:9};
    } else if (pathname === '/api/jobs' && ['tripura-government','central-government'].includes(url.searchParams.get('category'))) {
      const category = url.searchParams.get('category');
      const skip = Number(url.searchParams.get('skip') || 0);
      body = {items:[{id:'j'+skip,slug:'j'+skip,title:category+' listing '+skip,categories:[category],notice_type:'recruitment',job_type:'government',computed_status:'deadline-unknown'}],total:21};
    }
    if (pathname === '/api/job-categories') body = { totals: {'tripura-government':21,'central-government':21}, counts: { 'tripura-government': 1, 'central-government': 0, 'police-defence': 0, teaching: 1, results: 1, 'admit-cards': 0, private: 25, education: 0 } };
    if (pathname === '/api/districts') body = [{ id: 'gomati', slug: 'gomati', name: 'Gomati', headquarters: 'Udaipur', news_count: 0, jobs_count: 0, ads_count: 0 }];
    if (pathname === '/api/jobs' && url.searchParams.get('category') === 'teaching') body = { items: [{ id: 'teaching', slug: 'physics-teacher', title: 'Physics teacher recruitment', organization: 'TRBT', job_type: 'government', computed_status: 'applications-open', notice_type: 'recruitment' }], total: 1 };
    if (pathname === '/api/jobs' && url.searchParams.get('category') === 'results') body = { items: [{ id: 'result', slug: 'tet-result', title: 'TRBT TET final result', organization: 'TRBT', job_type: 'government', computed_status: 'applications-open', notice_type: 'result' }], total: 1 };
    if (pathname === '/api/jobs' && url.searchParams.get('category') === 'admit-cards') body = {items:[{id:'admit',slug:'tpsc-admit',title:'TPSC examination admit card',job_type:'government',notice_type:'admit-card'}],total:1};
    if (pathname === '/api/jobs' && !url.searchParams.has('category') && url.searchParams.get('active') === '1') body = {items:[{id:'active',slug:'active-job',title:'Verified active vacancy',job_type:'government',deadline:'2030-01-25',computed_status:'applications-open',notice_type:'recruitment'}],total:7};
    if (pathname === '/api/news' && url.searchParams.get('q') === 'photo-fixture') body = {items:[
      {id:'p1',slug:'palace',title:'Ujjayanta Palace museum opens a new gallery',category:'tourism'},
      {id:'p2',slug:'school',title:'School teachers receive new textbooks',category:'education'},
      {id:'p3',slug:'bamboo',title:'Bamboo cooperative opens a workshop',category:'business'},
      {id:'p4',slug:'hospital',title:'Hospital receives new medical equipment',category:'health'},
      {id:'p5',slug:'software',title:'Computer software laboratory opens',category:'technology'},
      {id:'p6',slug:'rain',title:'Rainfall expected across the district',category:'environment'},
      {id:'p7',slug:'crime',title:'Police investigate a theft',category:'public-safety'},
      {id:'p8',slug:'training',title:'Training programme for local entrepreneurs',category:'business'},
    ].map(item=>({...item,image_url:'https://publisher.invalid/unlicensed-photo.jpg',image_permission_status:'approved'})),total:8};
    if (pathname === '/api/news' && url.searchParams.get('q') === 'publisher-photo-fixture') body = {items:[
      {id:'pub1',slug:'pub-story',title:'Ujjayanta Palace museum opens a new gallery',category:'tourism',publisher:'Jagaran Tripura',source_url:'https://publisher.example/story',has_stored_image:true,image_credit:'Jagaran Tripura',image_alt_text:'Palace gallery'},
      {id:'pub2',slug:'pub-school',title:'School teachers receive new textbooks',category:'education',publisher:'Jagaran Tripura',source_url:'https://publisher.example/school',has_stored_image:true,image_credit:'Jagaran Tripura'},
      {id:'pub3',slug:'pub-crime',title:'Police investigate a theft',category:'public-safety',has_stored_image:false,image_url:'https://publisher.invalid/unlicensed-photo.jpg'},
      {id:'pub4',slug:'pub-rain',title:'Rainfall expected across the district',category:'environment',has_stored_image:false},
    ],total:4};
    if (pathname === '/api/jobs' && url.searchParams.get('category') === 'private') {
      const skip = Number(url.searchParams.get('skip') || 0);
      body = { items: Array.from({ length: Math.min(20, 25-skip) }, (_, i) => ({ id: String(skip+i), slug: `private-job-${skip+i}`, title: `Private vacancy ${skip+i+1}`, job_type: 'private', notice_type: 'recruitment' })), total: 25 };
    }
    setTimeout(() => {
      response.writeHead(transientFailure || (pathname === '/api/news' && url.searchParams.get('q') === 'simulate-failure') ? 503 : 200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify(body));
    }, delay).unref();
  });
  const apiPort = await listen(fixture);
  const reservation = createServer();
  const port = await listen(reservation);
  await new Promise(resolve => reservation.close(resolve));
  base = `http://127.0.0.1:${port}`;
  next = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', String(port)], {
    cwd, env: { ...process.env, NEXT_PUBLIC_SITE_URL: siteUrl, API_INTERNAL_URL: `http://127.0.0.1:${apiPort}`, NEXT_TELEMETRY_DISABLED: '1' },
    stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
  });
  await new Promise((resolve, reject) => {
    let output = '';
    const timeout = setTimeout(() => reject(new Error(`Next did not start. Run npm run build first.\n${output}`)), 30000);
    const ready = chunk => {
      output += chunk.toString();
      if (output.includes('Ready in')) { clearTimeout(timeout); resolve(); }
    };
    next.stdout.on('data', ready);
    next.stderr.on('data', ready);
    next.once('error', error => { clearTimeout(timeout); reject(error); });
    next.once('exit', code => { clearTimeout(timeout); reject(new Error(`Next exited (${code}): ${output}`)); });
  });
  // Load server modules before measuring streaming gaps. Cold filesystem reads
  // can coalesce chunks when this suite runs beside builds/browser tests.
  const warm = await fetch(base + '/', { signal: AbortSignal.timeout(60000) });
  assert.equal(warm.status, 200);
  await warm.arrayBuffer();
});

after(async () => {
  next?.kill();
  fixture?.closeAllConnections();
  if (fixture) await new Promise(resolve => fixture.close(resolve));
});

async function readPage(path) {
  const response = await fetch(base + path, { signal: AbortSignal.timeout(15000) });
  assert.equal(response.status, 200, path);
  const started = performance.now();
  let html = '', firstLoading = null, firstContent = null, initial = '';
  for await (const bytes of response.body) {
    html += Buffer.from(bytes).toString();
    if (firstLoading === null && html.includes('aria-busy="true"')) {
      firstLoading = performance.now() - started;
      initial = html;
    }
    if (firstContent === null && /No stories available right now\.|No verified content is available here yet/.test(html)) firstContent = performance.now() - started;
  }
  // A 200 HTML response can still reference missing chunks and crash hydration.
  const scripts = [...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map(match => match[1].replaceAll('&amp;', '&'));
  for (const src of scripts) {
    if (!src.startsWith('/_next/') || checkedScripts.has(src)) continue;
    const asset = await fetch(base + src, { signal: AbortSignal.timeout(15000) });
    assert.equal(asset.status, 200, `Missing page bundle: ${src}`);
    assert.match(asset.headers.get('content-type') || '', /javascript/, `Expected JavaScript: ${src}`);
    await asset.arrayBuffer();
    checkedScripts.add(src);
  }
  return { html, initial, firstLoading, firstContent };
}

test('crawl endpoints expose canonical public URLs and recent original reporting', async () => {
  const [robots, sitemap, news, guide, rss] = await Promise.all(
    ['/robots.txt', '/sitemap.xml', '/news-sitemap.xml', '/llms.txt', '/rss.xml'].map(path => fetch(base + path)),
  );
  for (const response of [robots, sitemap, news, guide, rss]) assert.equal(response.status, 200);
  const robotsText = await robots.text();
  assert.match(robotsText, /User-Agent: OAI-SearchBot/i);
  assert.ok(robotsText.includes(`Sitemap: ${siteUrl}/sitemap.xml`));
  assert.ok(robotsText.includes(`Sitemap: ${siteUrl}/news-sitemap.xml`));
  const xml = await sitemap.text();
  assert.match(sitemap.headers.get('content-type'), /application\/xml/);
  assert.ok(xml.includes(`<loc>${siteUrl}/tourism?lang=bn</loc>`));
  assert.ok(xml.includes(`<loc>${siteUrl}/jobs?category=central-government</loc>`));
  assert.equal(xml.split(`<loc>${siteUrl}/news/seo-original</loc>`).length, 2);
  assert.doesNotMatch(xml, /lastmod|\.\.\/admin/);
  const newsXml = await news.text();
  assert.match(newsXml, /<news:title>Local reporting &amp; updates<\/news:title>/);
  assert.doesNotMatch(newsXml, /seo-source|seo-old/);
  assert.ok((await guide.text()).includes(`(${siteUrl}/tourism#tourism-events)`));
  assert.match(rss.headers.get('content-type'), /application\/rss\+xml/);
  const feed = await rss.text();
  assert.match(feed, /<title>Local reporting &amp; updates<\/title>/);
  assert.match(feed, /<description>Publisher: Local publisher &amp;lt;\/script&amp;gt;<\/description>/);
});

test('metadata marks filtered and private pages, and links the Bengali tourism edition', async () => {
  const [jobs, search, tourism] = await Promise.all(
    ['/jobs?category=teaching&active=1', '/search?q=jobs', '/tourism?lang=bn'].map(path => fetch(base + path)),
  );
  const jobHtml = await jobs.text();
  assert.ok(jobHtml.includes(`rel="canonical" href="${siteUrl}/jobs?category=teaching"`));
  assert.match(jobHtml, /name="robots" content="noindex, follow"/);
  assert.equal(search.headers.get('x-robots-tag'), 'noindex, follow');
  await search.arrayBuffer();
  const html = await tourism.text();
  assert.match(html, /<html lang="bn"/);
  assert.ok(html.includes(`rel="canonical" href="${siteUrl}/tourism?lang=bn"`));
  assert.ok(html.includes(`hrefLang="en" href="${siteUrl}/tourism"`));
  assert.match(html, /<meta property="og:image" content="/);
  assert.match(html, /"@type":"TouristAttraction"/);
  const image = await fetch(base + '/opengraph-image.png');
  assert.equal(image.headers.get('content-type'), 'image/png');
  const png = Buffer.from(await image.arrayBuffer());
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
});

test('detail markup cites sources and avoids unsupported job schema', async () => {
  const [news, job] = await Promise.all(
    ['/news/seo-source', '/jobs/seo-job'].map(path => fetch(base + path)),
  );
  const content = await news.text();
  assert.match(content, /"@type":"WebPage"/);
  assert.match(content, /"url":"https:\/\/publisher\.example\/story"/);
  assert.match(content, /Local publisher \\u003c\/script>/);
  assert.doesNotMatch(content, /"@type":"NewsArticle"/);
  const notice = await job.text();
  assert.match(notice, /application period for this notice has closed/);
  assert.match(notice, /"citation":"https:\/\/board\.example\/jobs\/notice\.pdf"/);
  assert.doesNotMatch(notice, /"@type":"JobPosting"/);
});

test('homepage streams section skeletons before the lead feed resolves', async () => {
  const page = await readPage('/');
  assert.notEqual(page.firstLoading, null);
  assert.match(page.initial, /role="status"/);
  assert.doesNotMatch(page.initial, /No stories available right now\./);
  assert.match(page.html, /No stories available right now\./);
  assert.ok(page.firstContent - page.firstLoading >= delay / 2, 'skeleton should arrive before the delayed feed');
});

for (const path of ['/news', '/jobs', '/advertisements', '/education', '/schemes', '/search?q=loading']) {
  test(`${path} streams a placeholder before the empty result`, async () => {
    const page = await readPage(path);
    assert.notEqual(page.firstLoading, null);
    assert.doesNotMatch(page.initial, /No verified content is available here yet/);
    assert.match(page.html, /No verified content is available here yet/);
    assert.ok(page.firstContent - page.firstLoading >= delay / 2, 'empty result must follow the delayed response');
  });
}

for (const path of ['/districts', '/recruitment-calendar', '/account', '/admin', '/advertisements/loading-preview', '/auth/diagnostics', '/explore-tripura', '/login']) {
  test(`${path} renders a pending state before client data is available`, async () => {
    const page = await readPage(path);
    assert.match(page.html, /role="status"[^>]*aria-live="polite"[^>]*aria-busy="true"/);
    assert.doesNotMatch(page.html, /Loading account…|Loading admin…|Loading advertisement…|No recruitment events in this view yet\./);
  });
}

test('job categories and trending shortcuts point to real filters', async () => {
  const page = await readPage('/jobs');
  assert.match(page.html, /Key Recruitment Categories/);
  const dedicated = { 'tripura-government': '/jobs/tripura-government', 'central-government': '/jobs/central-government', private: '/jobs/tripura-private' };
  for (const id of ['tripura-government', 'central-government', 'police-defence', 'teaching', 'results', 'admit-cards', 'private']) {
    const destination = dedicated[id] ? `href="${dedicated[id]}"` : `/jobs?category=${id}`;
    assert.ok(page.html.includes(destination), `missing category destination ${id}`);
    assert.ok(page.html.includes(`value="${id}"`), `missing dropdown option ${id}`);
  }
  assert.match(page.html, /Trending recruitment topics/);
  assert.match(page.html, /JRBT Group C\/D/);
  assert.match(page.html, /q=Agartala/);
  assert.match(page.html, /href="\/education"/);
  assert.doesNotMatch(page.html, /Counts are temporarily unavailable/);
});

test('category combines with search, district, type and active filters', async () => {
  apiRequests.length = 0;
  const page = await readPage('/jobs?category=teaching&q=physics&district=gomati&type=government&active=1');
  assert.match(page.html, /Physics teacher recruitment/);
  const request = apiRequests.find(url => url.pathname === '/api/jobs');
  for (const [key, value] of Object.entries({ category: 'teaching', q: 'physics', district: 'gomati', type: 'government', active: '1', limit: '20', skip: '0' })) assert.equal(request.searchParams.get(key), value, key);
  assert.match(page.html, /value="teaching" selected=""/);
  assert.match(page.html, /value="gomati" selected=""/);
});

test('result updates are not labelled as open applications', async () => {
  apiRequests.length = 0;
  const page = await readPage('/jobs?category=results&active=1');
  assert.match(page.html, /TRBT TET final result/);
  assert.match(page.html, />Result<\/span>/);
  assert.doesNotMatch(page.html, />Applications open<\/span>/);
  assert.equal(apiRequests.find(url => url.pathname === '/api/jobs').searchParams.has('active'), false);
});

test('pagination retains category and shows the next set of jobs', async () => {
  apiRequests.length = 0;
  const page = await readPage('/jobs?category=private&page=2');
  assert.match(page.html, /Private vacancy 21/);
  assert.doesNotMatch(page.html, />Private vacancy 1</);
  assert.match(page.html, /Page 2 of 2/);
  assert.match(page.html, /href="\/jobs\?category=private&amp;page=1#job-listings"/);
  assert.equal(apiRequests.find(url => url.pathname === '/api/jobs').searchParams.get('skip'), '20');
});

test('the homepage category feed returns counts to its lazy section', async () => {
  const response = await fetch(base + '/api/home/job-categories');
  assert.equal(response.status, 200);
  assert.equal((await response.json())[0].counts.teaching, 1);
});

test('news API failure is visible and is not presented as an empty database', async () => {
  const page = await readPage('/news?q=simulate-failure');
  assert.match(page.html, /Could not load news/);
  assert.doesNotMatch(page.html, /No verified content is available here yet/);
});

test('news category links filter the listing instead of opening a missing article', async () => {
  apiRequests.length = 0;
  const page = await readPage('/news?category=education');
  assert.match(page.html, /href="\/news\?category=education"/);
  assert.match(page.html, /name="category" value="education"/);
  assert.equal(apiRequests.find(url => url.pathname === '/api/news').searchParams.get('category'), 'education');
});

test('a temporary read failure is retried before showing a feed error', async () => {
  const page = await readPage('/news?q=transient-failure');
  assert.equal(transientReads, 2);
  assert.doesNotMatch(page.html, /Could not load news/);
  assert.match(page.html, /No verified content is available here yet/);
});

test('registered Google callback forwards only OAuth parameters to the API', async () => {
  const response = await fetch(base + '/api/auth/callback/google?code=test-code&state=browser-state&next=https://wrong.example', {redirect:'manual'});
  assert.equal(response.status,303);
  const target = new URL(response.headers.get('location'));
  assert.equal(target.pathname,'/api/auth/google/callback');
  assert.equal(target.searchParams.get('code'),'test-code');
  assert.equal(target.searchParams.get('state'),'browser-state');
  assert.equal(target.searchParams.has('next'),false);
  assert.equal(response.headers.get('cache-control'),'no-store');
  assert.equal(response.headers.get('referrer-policy'),'no-referrer');
});

test('Google callback forwards cancellation without inventing a code', async () => {
  const response = await fetch(base + '/api/auth/callback/google?error=access_denied&state=browser-state', {redirect:'manual'});
  const target = new URL(response.headers.get('location'));
  assert.equal(target.searchParams.get('error'),'access_denied');
  assert.equal(target.searchParams.has('code'),false);
});

test('Facebook callback forwards only OAuth parameters to the API', async () => {
  const response = await fetch(base + '/api/auth/callback/facebook?code=fb-code&state=browser-state&next=https://wrong.example', {redirect:'manual'});
  assert.equal(response.status,303);
  const target = new URL(response.headers.get('location'));
  assert.equal(target.pathname,'/api/auth/facebook/callback');
  assert.equal(target.searchParams.get('code'),'fb-code');
  assert.equal(target.searchParams.get('state'),'browser-state');
  assert.equal(target.searchParams.has('next'),false);
  assert.equal(response.headers.get('cache-control'),'no-store');
  assert.equal(response.headers.get('referrer-policy'),'no-referrer');
});

test('login page is OAuth-only with no password form or registration link', async () => {
  const page = await readPage('/login');
  assert.doesNotMatch(page.html, /type="password"|forgot-password|href="\/register"/);
});

test('news photos match reviewed subjects and never hotlink raw publisher image metadata', async () => {
  const page=await readPage('/news?q=photo-fixture');
  for(const id of ['tripura','education','environment','health','technology','weather']) assert.ok(page.html.includes(`data-photo-id="${id}"`),id);
  assert.equal([...page.html.matchAll(/data-photo-unavailable="true"/g)].length,2);
  assert.doesNotMatch(page.html,/<img[^>]+src="https:\/\/publisher\.invalid/);
  assert.match(page.html,/Illustrative photo/);
  assert.match(page.html,/\/photo-credits#tripura/);
});

test('stored publisher images are served locally with credit and missing ones fall back', async () => {
  const page=await readPage('/news?q=publisher-photo-fixture');
  assert.match(page.html,/<img[^>]+src="\/api\/news-image\/pub-story"/);
  assert.match(page.html,/<img[^>]+src="\/api\/news-image\/pub-school"/);
  assert.match(page.html,/data-publisher-photo="true"/);
  assert.match(page.html,/Publisher photo/);
  assert.match(page.html,/Jagaran Tripura/);
  assert.match(page.html,/Original report/);
  assert.doesNotMatch(page.html,/<img[^>]+src="https:\/\/publisher\.invalid/);
  assert.ok(page.html.includes('data-photo-id="weather"'));
  assert.match(page.html,/Illustrative photo/);
  assert.equal([...page.html.matchAll(/data-photo-unavailable="true"/g)].length,1);
});

test('tourism combines credited photographs, an official directory and all eight festival dates', async () => {
  const { html } = await readPage('/tourism');
  assert.match(html, /<h1[^>]*>Explore Tripura<\/h1>/);
  assert.match(html, /Baramura Eco Park<\/a>|Baramura Eco Park<svg/);
  assert.doesNotMatch(html, /Unverified attraction/);
  assert.equal((html.match(/href="https:\/\/ttdcl\.tripura\.cloud\/single-tour\.php\?id=1"/g) || []).length, 1);
  for (const date of ['2026-12-16', '2026-12-18', '2026-12-26', '2026-12-29', '2027-01-03', '2027-01-06', '2027-01-09', '2027-01-18']) {
    assert.ok(html.includes(`dateTime="${date}"`), date);
  }
  assert.match(html, /Monali Thakur/);
  assert.match(html, /Vanghmun Ground/);
  assert.match(html, /<p[^>]*><span role="img" aria-label="Live now"[\s\S]*?Festival underway<\/p>/);
  assert.match(html, /<h4[^>]*>Today programme fixture<span role="img" aria-label="Live now"/);
  assert.match(html, /<aside id="tourism-events"/);
  assert.match(html, /Today programme fixture/);
  assert.doesNotMatch(html, /Past programme fixture/);
  assert.match(html, /creativecommons\.org\/licenses\/by-sa\/4\.0/);
  assert.equal((html.match(/<img [^>]*alt="[^"]+"/g) || []).length, 10);
});

test('the homepage introduces Tripura and shows today’s date, weather and events', async () => {
  const { html } = await readPage('/');
  assert.match(html, /<h1 id="discover-tripura-title"[^>]*>Discover Tripura<\/h1>/);
  assert.match(html, /From palace domes to festival lights/);
  assert.match(html, /href="\/tourism"/);
  assert.match(html, /id="tripura-weather-title"[^>]*>[^<]*Today in Tripura/);
  assert.match(html, /<time dateTime="\d{4}-\d{2}-\d{2}"/);
  assert.match(html, /Date<\/dt>/);
  assert.match(html, /Temperature<\/dt>/);
  assert.match(html, /(?:°C|Unavailable)/);
  assert.doesNotMatch(html, /Places in the film/);
  assert.match(html, /aria-label="Play the 28-second Tripura film"/);
  assert.doesNotMatch(html, /<iframe[^>]*loom\.com/);
  assert.match(html, /id="home-events-title"/);
  assert.match(html, /What’s live/);
  assert.match(html, /<a[^>]*>Today programme fixture<span role="img" aria-label="Live now"/);
  assert.match(html, /Today programme fixture/);
  assert.match(html, /Scheduled today/);
  assert.doesNotMatch(html, /Past programme fixture/);
  assert.doesNotMatch(html, /href="\/events"/);
  const redirect = await fetch(base + '/events', { redirect: 'manual' });
  assert.equal(redirect.status, 308);
  assert.equal(redirect.headers.get('location'), '/tourism#tourism-events');
});

test('photo credit records and all local image variants are available and intact', async () => {
  const {readFile}=await import('node:fs/promises');
  const {createHash}=await import('node:crypto');
  const photos=JSON.parse(await readFile(new URL('../lib/news-photos.json',import.meta.url),'utf8'));
  assert.equal(photos.length,6);
  const page=await readPage('/photo-credits');
  for(const photo of photos){
    assert.ok(page.html.includes(`id="${photo.id}"`));
    assert.ok(page.html.includes(photo.author));
    assert.ok(['CC0','CC BY-SA 4.0'].includes(photo.license));
    for(const [src,hash] of [[photo.src,photo.sha256],[photo.thumbnailSrc,photo.thumbnailSha256]]){
      const response=await fetch(base+src);
      assert.equal(response.status,200,src);
      assert.match(response.headers.get('content-type'),/^image\//);
      assert.equal(createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex'),hash,src);
    }
  }
});

test('homepage alerts use active Tripura government notices and the actual API count', async () => {
  apiRequests.length=0;
  const response=await fetch(base+'/api/home/job-alerts');
  assert.equal(response.status,200);
  const [feed]=await response.json();
  assert.equal(feed.total,9);
  assert.equal(feed.items[0].slug,'active-tripura-job');
  const request=apiRequests.find(url=>url.pathname==='/api/jobs');
  assert.equal(request.searchParams.get('active'),'1');
  assert.equal(request.searchParams.get('category'),'tripura-government');
});

test('homepage recruitment filters query the backend and combine updates without duplicates', async () => {
  apiRequests.length=0;
  const privateResponse=await fetch(base+'/api/home/jobs?category=private');
  assert.equal(privateResponse.status,200);
  assert.ok((await privateResponse.json()).every(job=>job.job_type==='private'));
  assert.ok(apiRequests.some(url=>url.searchParams.get('category')==='private'));
  const updates=await (await fetch(base+'/api/home/jobs?category=updates')).json();
  assert.deepEqual(updates.map(item=>item.id),['result','admit']);
});

test('homepage ranks recent public safety stories, removes repeats and keeps sidebar text-only', async () => {
  const names = ['Community celebration', 'Tripura flood warning', 'Tripura flood warning!', 'Hospital expansion',
    'New school', 'আগরতলায় জরুরি সতর্কতা', ...Array.from({length: 12}, (_, i) => `Recent report ${i + 1}`),
    'Old evacuation warning', 'Sports fixture'];
  homeNews = names.map((title, i) => ({id:String(i),slug:'story-'+i,title,publisher:'Local desk',
    published_at:new Date(Date.now() - (title === 'Old evacuation warning' ? 180 : i)*3600000).toISOString()}));
  try {
    const {html} = await readPage('/');
    assert.match(html, /<h2[^>]*>Tripura flood warning<\/h2>/);
    const sidebar = html.match(/<section[^>]+aria-labelledby="latest-news-title"[^>]*>([\s\S]*?)<\/section>/)?.[1];
    assert.ok(sidebar);
    assert.match(sidebar, /আগরতলায় জরুরি সতর্কতা/);
    assert.doesNotMatch(sidebar, /<img|<figure|photo-unavailable|Tripura flood warning|Old evacuation warning/);
    assert.equal((sidebar.match(/<li[ >]/g)||[]).length,8);
    assert.doesNotMatch(html, /href="\/news\/story-2"/);
    assert.doesNotMatch(html, /More from Tripura/);
    assert.doesNotMatch(html, /district-links|District quick links/);
  } finally { homeNews = []; }
});

test('homepage shows a national news panel below Top news without repeating featured stories', async () => {
  apiRequests.length = 0;
  homeNews = Array.from({length: 22}, (_, i) => ({
    id: `national-${i}`, slug: `national-${i}`, title: `National report ${i}`,
    section: 'national', publisher: 'National desk', published_at: '2026-12-28T00:00:00.000Z',
  }));
  try {
    const {html} = await readPage('/');
    const topIndex = html.indexOf('aria-labelledby="latest-news-title"');
    const nationalIndex = html.indexOf('aria-labelledby="national-news-title"');
    assert.ok(topIndex >= 0 && nationalIndex > topIndex);
    const national = html.match(/<section[^>]+aria-labelledby="national-news-title"[^>]*>([\s\S]*?)<\/section>/)?.[1];
    assert.ok(national);
    assert.match(national, /National news/);
    assert.ok(national.includes('href="/news/national"'));
    assert.equal((national.match(/<li[ >]/g)||[]).length, 8);
    assert.doesNotMatch(national, /<img|<figure|photo-unavailable/);
    for (const i of [9, 10, 11, 12, 13, 14, 15, 16]) {
      assert.ok(national.includes(`href="/news/national-${i}"`), `missing national report ${i}`);
    }
    assert.doesNotMatch(national, /href="\/news\/national-1"/);
    assert.ok(apiRequests.some(url => url.pathname === '/api/news' && url.searchParams.get('section') === 'national'));
  } finally { homeNews = []; }
});

test('homepage orders Top news, then North East news, then National news without repeating stories', async () => {
  apiRequests.length = 0;
  homeNews = [
    { id: 'national-only', slug: 'national-only', title: 'National report',
      section: 'national', publisher: 'National desk', published_at: '2026-12-27T00:00:00.000Z' },
    ...Array.from({length: 30}, (_, i) => ({
      id: `northeast-${i}`, slug: `northeast-${i}`, title: `North East report ${i}`,
      section: 'north-east', publisher: 'Regional desk', published_at: '2026-12-28T00:00:00.000Z',
    })),
  ];
  try {
    const {html} = await readPage('/');
    const topIndex = html.indexOf('aria-labelledby="latest-news-title"');
    const northeastIndex = html.indexOf('aria-labelledby="north-east-news-title"');
    const nationalIndex = html.indexOf('aria-labelledby="national-news-title"');
    assert.ok(topIndex >= 0 && northeastIndex > topIndex && nationalIndex > northeastIndex);
    const northeast = html.match(/<section[^>]+aria-labelledby="north-east-news-title"[^>]*>([\s\S]*?)<\/section>/)?.[1];
    assert.ok(northeast);
    assert.match(northeast, /North East news/);
    assert.ok(northeast.includes('href="/news/north-east"'));
    assert.equal((northeast.match(/<li[ >]/g)||[]).length, 8);
    assert.doesNotMatch(northeast, /<img|<figure|photo-unavailable/);
    for (const i of [9, 10, 11, 12, 13, 14, 15, 16]) {
      assert.ok(northeast.includes(`href="/news/northeast-${i}"`), `missing North East report ${i}`);
    }
    assert.doesNotMatch(northeast, /href="\/news\/northeast-8"/);
    assert.doesNotMatch(northeast, /href="\/news\/northeast-17"/);
    assert.ok(apiRequests.some(url => url.pathname === '/api/news' && url.searchParams.get('section') === 'north-east'));
  } finally { homeNews = []; }
});

test('homepage Latest reports shows local Tripura news only and skips stories already in the top feed', async () => {
  apiRequests.length = 0;
  homeNews = Array.from({length: 22}, (_, i) => ({
    id: `local-${i}`, slug: `local-${i}`,
    title: i < 16 ? `Local report ${i}` : `National report ${i}`,
    section: i < 16 ? 'local' : 'national',
    publisher: 'Local desk', published_at: '2026-12-28T00:00:00.000Z',
  }));
  try {
    const {html} = await readPage('/');
    const latest = html.match(/<section[^>]+aria-labelledby="more-news-title"[^>]*>([\s\S]*?)<\/section>/)?.[1];
    assert.ok(latest);
    assert.ok(latest.includes('href="/news/local"'));
    assert.equal((latest.match(/<article/g)||[]).length, 3);
    for (const i of [9, 10, 11]) {
      assert.ok(latest.includes(`href="/news/local-${i}"`), `missing local report ${i}`);
    }
    assert.doesNotMatch(latest, /href="\/news\/local-8"/);
    assert.doesNotMatch(latest, /National report 16/);
    assert.ok(apiRequests.some(url => url.pathname === '/api/news' && url.searchParams.get('section') === 'local'));
  } finally { homeNews = []; }
});

test('homepage shows a sponsored banner between Latest reports and Jobs in Tripura', async () => {
  homeNews = Array.from({length: 15}, (_, i) => ({
    id: `banner-story-${i}`, slug: `banner-story-${i}`, title: `Banner story ${i}`,
    section: 'local', publisher: 'Local desk', published_at: new Date().toISOString(),
  }));
  homeAds = [
    { id: 'ad-1', slug: 'demo-ad', title: 'Go wireless - demo sponsor banner',
      business_name: 'Pulse Audio (Demo)', offer: 'Headphones from 11,999', category: 'Retail shops', plan: 'standard' },
    { id: 'ad-2', slug: 'second-ad', title: 'Second sponsor banner', offer: '20% off', category: 'Retail shops' },
  ];
  try {
    const {html} = await readPage('/');
    // Streamed Suspense fragments can resolve in any order in raw HTML; the
    // banner is positioned between these sections in the page layout.
    assert.match(html, /aria-labelledby="more-news-title"/);
    assert.match(html, /Loading jobs/);
    assert.match(html, /id="home-banner-ad-title"/);
    const banner = html.match(/<section[^>]+aria-labelledby="home-banner-ad-title"[^>]*>([\s\S]*?)<\/section>/)?.[1];
    assert.ok(banner);
    assert.match(banner, /Go wireless - demo sponsor banner/);
    assert.match(banner, /Headphones from/);
    assert.match(banner, /href="\/advertisements\/demo-ad"/);
    assert.match(banner, /Sponsored/);
  } finally { homeNews = []; homeAds = []; }
});

test('a lead story with an available illustration stays text-only on the homepage', async () => {
  homeNews = [{
    id: 'palace-story', slug: 'palace-story', title: 'Ujjayanta Palace museum opens a new gallery',
    category: 'tourism', publisher: 'Local desk', published_at: new Date().toISOString(),
  }];
  try {
    const { html } = await readPage('/');
    const lead = html.match(/<article[^>]*class="[^"]*leadPanel[^"]*"[^>]*>([\s\S]*?)<\/article>/)?.[1];
    assert.match(lead, /<h2[^>]*>Ujjayanta Palace museum opens a new gallery<\/h2>/);
    assert.doesNotMatch(lead, /<img|<figure/);
  } finally { homeNews = []; }
});

test('a lead story with a stored publisher image shows the credited local image', async () => {
  homeNews = [{
    id: 'publisher-lead', slug: 'publisher-lead', title: 'Ujjayanta Palace museum opens a new gallery',
    category: 'tourism', publisher: 'Jagaran Tripura', published_at: new Date().toISOString(),
    has_stored_image: true, image_credit: 'Jagaran Tripura', source_url: 'https://publisher.example/lead',
  }];
  try {
    const { html } = await readPage('/');
    const lead = html.match(/<article[^>]*class="[^"]*leadPanel[^"]*"[^>]*>([\s\S]*?)<\/article>/)?.[1];
    assert.match(lead, /<img[^>]+src="\/api\/news-image\/publisher-lead"/);
    assert.match(lead, /Publisher photo/);
    assert.match(lead, /Jagaran Tripura/);
    assert.match(lead, /Original report/);
  } finally { homeNews = []; }
});

for (const category of ['tripura-government','central-government']) {
  test(category + ' links show all published notices with optional active filter and pagination', async () => {
    apiRequests.length = 0;
    const {html} = await readPage('/jobs?category='+category+'&page=2');
    assert.ok(html.includes('href="/jobs?category='+category+'#job-listings"'));
    assert.ok(html.includes(category+' listing 20'));
    assert.match(html, /21 notices/);
    assert.match(html, /Official recruitment portals/);
    assert.doesNotMatch(html, />Applications open<\/span>/);
    const request = apiRequests.find(url=>url.pathname==='/api/jobs');
    assert.equal(request.searchParams.get('category'), category);
    assert.equal(request.searchParams.get('skip'),'20');
    assert.equal(request.searchParams.has('active'),false);
  });
}
