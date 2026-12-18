import re,hashlib,datetime,os,ipaddress,socket
from urllib.parse import urljoin,urlparse
import httpx, feedparser
from bs4 import BeautifulSoup
from . import models as M
from .ai import classify_district,classify_category,summarize,provider_translate
HEADERS={"User-Agent":"TripuraIndex/1.0 (+https://tripuraindex.in; news aggregation with source attribution)"}
def slugify(s):
 s=re.sub(r"[^a-z0-9]+","-",s.lower()).strip("-")[:90]; return s or hashlib.md5(s.encode()).hexdigest()[:10]
def uniq_slug(db,model,base,used=None):
 slug=base; i=2
 if used is None: used={s for (s,) in db.query(model.slug).all()}
 while slug in used: slug=f"{base}-{i}"; i+=1
 return slug
def used_slugs(db,model): return {s for (s,) in db.query(model.slug).all()}
def parse_date(v):
 if not v: return None
 try:
  if isinstance(v,datetime.datetime): return v if v.tzinfo else v.replace(tzinfo=datetime.timezone.utc)
  import email.utils
  dt=email.utils.parsedate_to_datetime(str(v))
  return dt if dt.tzinfo else dt.replace(tzinfo=datetime.timezone.utc)
 except Exception: return None
def district_id(db,slug):
 if not slug: return None
 d=db.query(M.District).filter(M.District.slug==slug).first(); return d.id if d else None
def safe_public_url(url):
 """SSRF guard for collector-fetched URLs: http(s) only, no localhost/private literals."""
 try:
  u=urlparse(url)
  if u.scheme not in ("http","https") or not u.hostname: return False
  h=u.hostname.lower()
  if h in ("localhost","127.0.0.1","0.0.0.0") or h.endswith(".local"): return False
  try:
   ip=ipaddress.ip_address(h)
   if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved: return False
  except ValueError: pass
  return True
 except Exception: return False
def fetch_article_image(url):
 """Metadata-only featured image discovery (og/twitter/JSON-LD). Returns (image_url, source, alt). No image re-hosting."""
 if not safe_public_url(url): return (None,None,None)
 try:
  r=httpx.get(url,headers=HEADERS,timeout=20,follow_redirects=True); r.raise_for_status()
  soup=BeautifulSoup(r.text[:400000],"html.parser")
  def meta(pairs):
   for k,v in pairs:
    t=soup.find("meta",attrs={k:v})
    if t and t.get("content"): return t["content"].strip()
   return None
  alt=meta([("property","og:image:alt"),("name","twitter:image:alt")])
  for pairs,src in [([("property","og:image"),("property","og:image:url")],"og:image"),([("name","twitter:image"),("name","twitter:image:src")],"twitter:image")]:
   v=meta(pairs)
   if v: return (urljoin(url,v),src,alt)
  for sc in soup.find_all("script",type="application/ld+json"):
   try:
    import json; d=json.loads(sc.string or "")
    stack=[d] if isinstance(d,(dict,list)) else []
    items=d if isinstance(d,list) else [d]
    for it in items:
     if isinstance(it,dict) and it.get("image"):
      im=it["image"]; im=im.get("url") if isinstance(im,dict) else (im[0] if isinstance(im,list) else im)
      if isinstance(im,str) and im.startswith("http"): return (im,"json-ld",alt)
   except Exception: continue
  return (None,None,alt)
 except Exception:
  return (None,None,None)
def log_translation(db,item_type,item_id,status,provider=""):
 db.add(M.TranslationLog(item_type=item_type,item_id=str(item_id),lang="bn",status=status,provider=provider))
def materialize_calendar(db,job):
 """Idempotent recruitment events for a job (opening/closing). Deadline changes handled by caller via JobUpdate."""
 out=0
 for kind,dt in [("opening",job.application_start),("closing",job.deadline)]:
  if not dt: continue
  ex=db.query(M.RecruitmentEvent).filter_by(job_id=job.id,kind=kind,event_date=dt).first()
  if not ex:
   db.add(M.RecruitmentEvent(job_id=job.id,kind=kind,event_date=dt,title=f"{'Applications open' if kind=='opening' else 'Application deadline'}: {job.title}",source_url=job.notification_url or job.apply_url)); out+=1
 return out
def sync_calendar_all(db):
 n=0
 for j in db.query(M.Job).all():
  try: n+=materialize_calendar(db,j)
  except Exception: db.rollback()
 db.commit(); return {"created_events":n,"jobs":db.query(M.Job).count()}
def collect_news_source(db,src):
 found=created=0; err=""; img_limit=int(os.getenv("NEWS_IMAGE_FETCH_LIMIT","12")); img_done=0
 try:
  if not safe_public_url(src.url): raise ValueError("Source URL blocked by SSRF guard")
  if src.method=="rss":
   r=httpx.get(src.url,headers=HEADERS,timeout=25,follow_redirects=True); r.raise_for_status()
   feed=feedparser.parse(r.content); entries=feed.entries; publisher=(feed.feed.get("title") or src.name)
  else:
   r=httpx.get(src.url,headers=HEADERS,timeout=25,follow_redirects=True); r.raise_for_status()
   soup=BeautifulSoup(r.text,"html.parser"); entries=[]
   for a in soup.find_all("a",href=True):
    t=a.get_text(" ",strip=True)
    if len(t)>=25 and len(t)<=220: entries.append({"title":t,"link":urljoin(src.url,a["href"]),"summary":""})
   publisher=src.name
  found=len(entries); used=used_slugs(db,M.News); seen_urls=set()
  for e in entries[:40]:
   title=(e.get("title") or "").strip(); link=(e.get("link") or e.get("id") or "").strip()
   if not title or not link.startswith("http"): continue
   if link in seen_urls: continue
   seen_urls.add(link)
   if db.query(M.News).filter(M.News.source_url==link).first(): continue
   text=title+" "+(e.get("summary") or e.get("description") or "")
   dslug=classify_district(text); cat=classify_category(text)
   relevance = 1.0 if ("tripura" in text.lower() or dslug or src.trust>=80) else 0.55
   conf=round(min(.98,relevance*.7 + (0.2 if e.get("summary") else 0) + (0.1 if src.trust>=80 else 0)),2)
   summary=summarize(e.get("summary") or e.get("description") or "",title)
   bn=provider_translate(summary) if summary else None
   img=None; img_src=None; img_alt=None
   try:
    media=e.get("media_content") or []
    if media and media[0].get("url"): img=media[0]["url"]; img_src="rss-media"
    enc=e.get("enclosures") or []
    for en in enc:
     if str(en.get("type","")).startswith("image/") and en.get("href"): img=en["href"]; img_src="rss-enclosure"; break
   except Exception: pass
   if not img and img_done<img_limit:
    img,img_src,img_alt=fetch_article_image(link)
    if img: img_done+=1
   sl=uniq_slug(db,M.News,slugify(title),used); used.add(sl)
   try:
    did=district_id(db,dslug)
    row=M.News(slug=sl,title=title,summary=summary,summary_bn=bn,source_url=link,canonical_url=link,publisher=publisher,category=cat,district_id=did,language="en",image_url=img,image_source=img_src,image_alt_text=img_alt or title,image_status="found" if img else "missing",translation_status="done" if bn else "pending",published_at=parse_date(e.get("published") or e.get("updated")),status="published" if conf>=0.75 else "pending",confidence=conf,source_id=src.id)
    db.add(row); db.flush()
    if did: db.add(M.NewsDistrict(news_id=row.id,district_id=did))
    log_translation(db,"news",row.id,"done" if bn else "pending","ai-provider" if bn else "")
    db.commit(); created+=1
   except Exception: db.rollback()
  db.commit()
 except Exception as ex:
  err=str(ex)[:1000]; db.rollback()
 src.last_status="error" if err else "ok"; src.last_run_at=datetime.datetime.now(datetime.timezone.utc)
 db.add(M.SourceRun(source_id=src.id,status=src.last_status,found=found,created=created,error=err)); db.commit()
 return {"found":found,"created":created,"error":err}
def extract_pdf_fields(text):
 t=text or ""; low=t.lower(); deadline=None
 m=re.search(r"last date[^\d]{0,60}?(\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{1,2}\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{4})",low)
 if m:
  for fmt in ("%d-%m-%Y","%d/%m/%Y","%d.%m.%Y","%d-%m-%y","%d/%m/%y"):
   try: deadline=datetime.datetime.strptime(m.group(1).replace(".","-").replace("/","-"),fmt).date(); break
   except Exception: pass
 vac=None; m=re.search(r"(\d{1,5})\s+(posts|vacanc)",low)
 if m: vac=int(m.group(1))
 qual=None
 for q in ["graduate","post graduate","postgraduate","bachelor","master","diploma","iti","12th","higher secondary","madhyamik","b.ed","b.tech","mbbs"]:
  if q in low: qual=q.title(); break
 return {"deadline":str(deadline) if deadline else None,"vacancies":vac,"qualification":qual,"evidence_chars":len(t),"text_excerpt":t[:4000]}
def pdf_text(url):
 if not safe_public_url(url): return "",0
 r=httpx.get(url,headers=HEADERS,timeout=40,follow_redirects=True); r.raise_for_status()
 if len(r.content)>15_000_000: raise ValueError("PDF too large")
 if r.content[:4]!=b"%PDF": return "",0
 try:
  import fitz
  doc=fitz.open(stream=r.content,filetype="pdf")
  return "\n".join(p.get_text() for p in doc)[:120000],len(doc)
 except Exception:
  return "",0  # OCR fallback (tesseract in worker image); empty = quarantine fields, never invent
def collect_job_source(db,src):
 found=created=updated=0; err=""
 try:
  if not safe_public_url(src.url): raise ValueError("Source URL blocked by SSRF guard")
  r=httpx.get(src.url,headers=HEADERS,timeout=30,follow_redirects=True); r.raise_for_status()
  soup=BeautifulSoup(r.text,"html.parser"); links=[]
  for a in soup.find_all("a",href=True):
   t=a.get_text(" ",strip=True); href=urljoin(src.url,a["href"])
   if re.search(r"(recruit|notification|vacanc|advertisement|job|tpsc|trbt)",(t+" "+href).lower()): links.append((t,href))
   if href.lower().split("?")[0].endswith(".pdf"): links.append((t or "Recruitment notification",href))
  found=len(links); used=used_slugs(db,M.Job); seen=set()
  from sqlalchemy import or_ as _or
  for title,href in links[:25]:
   if href in seen: continue
   seen.add(href)
   fields={}
   existing=db.query(M.Job).filter(_or(M.Job.notification_url==href,M.Job.apply_url==href)).first()
   is_pdf=href.lower().split("?")[0].endswith(".pdf")
   if is_pdf:
    try: txt,pages=pdf_text(href); fields=extract_pdf_fields(txt); fields["pages"]=pages
    except Exception: fields={}
   if existing:
    # Corrigendum / deadline-extension handling: update + history, never duplicate
    if fields.get("deadline") and str(existing.deadline or "")!=fields["deadline"]:
     old=str(existing.deadline or ""); newd=datetime.date.fromisoformat(fields["deadline"])
     ev=db.query(M.RecruitmentEvent).filter_by(job_id=existing.id,kind="closing").order_by(M.RecruitmentEvent.event_date.desc()).first()
     db.add(M.JobUpdate(job_id=existing.id,field="deadline",old_value=old,new_value=fields["deadline"],note="Deadline updated from official notification/corrigendum"))
     if ev: ev.previous_date=existing.deadline; ev.event_date=newd; ev.title=f"Application deadline (updated): {existing.title}"
     existing.deadline=newd; materialize_calendar(db,existing); db.commit(); updated+=1
    continue
   if len(title)<8: title="Recruitment notification — "+urlparse(href).path.split("/")[-1]
   dslug=classify_district(title+" "+src.name)
   conf=0.85 if is_pdf else 0.6
   sl=uniq_slug(db,M.Job,slugify(title),used); used.add(sl)
   try:
    did=district_id(db,dslug)
    ev={k:v for k,v in fields.items()}
    row=M.Job(slug=sl,title=title[:300],organization=src.name,job_type="government" if src.trust>=80 else "private",district_id=did,qualification=fields.get("qualification"),vacancies=fields.get("vacancies"),deadline=datetime.date.fromisoformat(fields["deadline"]) if fields.get("deadline") else None,notification_url=href if is_pdf else None,apply_url=href,source_url=src.url,source_id=src.id,status="published" if conf>=0.8 else "pending",confidence=conf,evidence=ev,translation_status="pending")
    db.add(row); db.flush()
    if did: db.add(M.JobDistrict(job_id=row.id,district_id=did))
    if is_pdf and fields.get("text_excerpt"): db.add(M.OfficialDocument(job_id=row.id,title=title[:300],url=href,text_excerpt=fields["text_excerpt"][:4000],page_count=fields.get("pages")))
    materialize_calendar(db,row); db.commit(); created+=1
   except Exception: db.rollback()
  db.commit()
 except Exception as ex:
  err=str(ex)[:1000]; db.rollback()
 src.last_status="error" if err else "ok"; src.last_run_at=datetime.datetime.now(datetime.timezone.utc)
 db.add(M.SourceRun(source_id=src.id,status=src.last_status,found=found,created=created,error=err)); db.commit()
 return {"found":found,"created":created,"updated":updated,"error":err}
def translate_pending(db,limit=50):
 """Run Bengali pipeline on pending records. Without an AI provider key records stay 'pending' (honest, frontend shows notice)."""
 done=0
 for kind,model in [("news",M.News),("job",M.Job),("video",M.Video),("advertisement",M.Ad),("education",M.Education),("scheme",M.Scheme)]:
  try: rows=db.query(model).filter(model.translation_status=="pending").limit(limit).all()
  except Exception: continue
  for row in rows:
   src=getattr(row,"summary",None) or getattr(row,"title","")
   bn=provider_translate(src) if src else None
   if bn:
    if hasattr(row,"summary_bn") and getattr(row,"summary",None): row.summary_bn=bn
    setattr(row,"title_bn",bn[:500]); row.translation_status="done"; row.translation_updated_at=datetime.datetime.now(datetime.timezone.utc) if hasattr(row,"translation_updated_at") else None; done+=1
   log_translation(db,kind,row.id,"done" if bn else "pending","ai-provider" if bn else "")
  db.commit()
 return {"translated":done}
def translation_coverage(db):
 out={}
 for kind,model in [("news",M.News),("jobs",M.Job),("videos",M.Video),("advertisements",M.Ad),("education",M.Education),("schemes",M.Scheme)]:
  total=db.query(model).count(); dn=db.query(model).filter(model.translation_status=="done").count()
  out[kind]={"total":total,"translated":dn,"pending":total-dn,"pct":round(100*dn/total,1) if total else 100.0}
 return out
def sync_youtube(db):
 """YouTube sync: official Data API v3 if YOUTUBE_API_KEY set, else official channel RSS feeds (no key). Quota-aware: API path batches video details."""
 key=os.getenv("YOUTUBE_API_KEY",""); chans=db.query(M.YoutubeChannel).filter(M.YoutubeChannel.enabled==True).all()
 if not chans: return {"channels":0,"created":0,"error":"No YouTube channels configured. Add verified channel IDs in Admin (youtube_channels) or via YOUTUBE_CHANNEL_IDS env seeding."}
 created=0; errors=[]
 used=used_slugs(db,M.Video)
 for ch in chans:
  try:
   entries=[]
   if key:
    r=httpx.get("https://www.googleapis.com/youtube/v3/channels",params={"part":"contentDetails","id":ch.channel_id,"key":key},headers=HEADERS,timeout=30); r.raise_for_status()
    uploads=r.json()["items"][0]["contentDetails"]["relatedPlaylists"]["uploads"]
    r=httpx.get("https://www.googleapis.com/youtube/v3/playlistItems",params={"part":"snippet","playlistId":uploads,"maxResults":20,"key":key},headers=HEADERS,timeout=30); r.raise_for_status()
    vids=[i["snippet"]["resourceId"]["videoId"] for i in r.json().get("items",[])]
    if vids:
     r=httpx.get("https://www.googleapis.com/youtube/v3/videos",params={"part":"snippet,contentDetails","id":",".join(vids),"key":key},headers=HEADERS,timeout=30); r.raise_for_status()
     for it in r.json().get("items",[]):
      sn=it["snippet"]; th=(sn.get("thumbnails") or {}).get("high") or (sn.get("thumbnails") or {}).get("default") or {}
      entries.append({"id":it["id"],"title":sn.get("title"),"published":sn.get("publishedAt"),"thumb":th.get("url"),"channel":sn.get("channelTitle"),"desc":sn.get("description"),"duration":(it.get("contentDetails") or {}).get("duration")})
   else:
    r=httpx.get(f"https://www.youtube.com/feeds/videos.xml?channel_id={ch.channel_id}",headers=HEADERS,timeout=30,follow_redirects=True); r.raise_for_status()
    feed=feedparser.parse(r.content)
    for e in feed.entries[:20]:
     vid=(e.get("id") or "").split(":")[-1]
     entries.append({"id":vid,"title":e.get("title"),"published":e.get("published"),"thumb":f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg","channel":ch.name,"desc":(e.get("summary") or "")[:1000]})
   for e in entries:
    vid=e.get("id")
    if not vid or db.query(M.Video).filter_by(youtube_id=vid).first(): continue
    title=e.get("title") or "YouTube video"
    lang="bn" if re.search(r"[\u0980-\u09FF]",title) else "en"
    sl=uniq_slug(db,M.Video,slugify(title),used); used.add(sl)
    db.add(M.Video(slug=sl,title=title,channel=e.get("channel") or ch.name,channel_ref_id=ch.id,channel_slug=ch.slug,youtube_id=vid,url=f"https://www.youtube.com/watch?v={vid}",thumbnail=e.get("thumb"),description=e.get("desc"),duration=e.get("duration"),language=lang,category=classify_category(title),district_id=district_id(db,classify_district(title)),published_at=parse_date(e.get("published")),translation_status="pending"))
    db.commit(); created+=1
   ch.last_status="ok"; ch.last_synced_at=datetime.datetime.now(datetime.timezone.utc)
  except Exception as ex:
   errors.append(f"{ch.name}: {str(ex)[:200]}"); ch.last_status="error"
  db.commit()
 db.add(M.Log(kind="youtube_sync",message=f"created={created} errors={errors}",meta={"created":created})); db.commit()
 return {"channels":len(chans),"created":created,"errors":errors,"mode":"api" if key else "rss"}
