import { api } from '@/lib/api';

// Keep the existing server-side API address and restrict requests to public homepage feeds.
const feeds = {
  'job-categories': '/api/job-categories',
  deadlines: '/api/recruitment-calendar',
  ads: '/api/advertisements?placement=homepage&limit=6',
  'ads-square': '/api/advertisements?placement=homepage&limit=6',
  education: '/api/education',
  schemes: '/api/schemes',
  districts: '/api/districts',
  events: '/api/events',
};

export async function GET(request: Request, props: { params: Promise<{ section: string }> }) {
  const params = await props.params;
  const { section } = params;
  const options = { signal: request.signal };
  const unavailable = () => Response.json({ error: 'Feed unavailable' }, { status: 502 });

  if (section === 'jobs') {
    const input=new URL(request.url).searchParams;
    if(input.get('category')==='updates'){
      const responses=await Promise.all([api('/api/jobs?category=results&limit=20',options),api('/api/jobs?category=admit-cards&limit=20',options)]);
      if(responses.some(data=>!Array.isArray(data?.items)))return unavailable();
      return Response.json([...new Map(responses.flatMap(data=>data.items).map(item=>[item.id,item])).values()]);
    }
    const query=new URLSearchParams({limit:'40'});
    for(const key of ['category','district']){const value=input.get(key);if(value)query.set(key,value)}
    const data = await api(`/api/jobs?${query}`, options);
    return Array.isArray(data?.items) ? Response.json(data.items) : unavailable();
  }
  if (section === 'job-alerts') {
    const data = await api('/api/jobs?active=1&category=tripura-government&limit=4', options);
    return Array.isArray(data?.items) ? Response.json([{items:data.items,total:data.total}]) : unavailable();
  }

  if (!Object.hasOwn(feeds, section)) {
    return new Response(null, { status: 404 });
  }

  const data = await api(feeds[section as keyof typeof feeds], options);
  if (section === 'job-categories') {
    return data?.counts ? Response.json([{ counts: data.counts, totals: data.totals }]) : unavailable();
  }
  if (section === 'deadlines') {
    if (!Array.isArray(data?.events)) return unavailable();
    return Response.json(data.events
      .filter(event => event.kind === 'closing' && event.status !== 'closed')
      .slice(0, 4));
  }

  const items = data?.items ?? data;
  return Array.isArray(items) ? Response.json(items) : unavailable();
}
