import os,re,httpx
DISTRICT_KEYWORDS={"west-tripura":["agartala","west tripura","sadar","পশ্চিম ত্রিপুরা","আগরতলা"],"sepahijala":["sepahijala","sipahijala","bishramganj","sonamura","সেপাহীজলা"],"gomati":["gomati","udaipur","amarpur","গোমতী","উদয়পুর"],"south-tripura":["south tripura","belonia","sabroom","দক্ষিণ ত্রিপুরা"],"khowai":["khowai","teliamura","খোয়াই"],"dhalai":["dhalai","ambassa","kamalpur","ধলাই"],"unakoti":["unakoti","unokoti","kailashahar","kumarghat","ঊনকোটি"],"north-tripura":["north tripura","dharmanagar","panisagar","উত্তর ত্রিপুরা"]}
CATEGORY_KEYWORDS={"education":["exam","school","university","student","madhyamik","higher secondary","admission","scholarship","tbse","পরীক্ষা","বৃত্তি","ভর্তি"],"employment":["job","vacancy","recruitment","tpsc","trbt","appointment","চাকরি","নিয়োগ","শূন্যপদ"],"health":["hospital","health","doctor","medical","nhm"],"sports":["sport","cricket","football","tournament"],"culture":["culture","festival","music","dance","heritage"],"tourism":["tourism","tourist","hotel"],"business":["business","market","trade","industry"],"infrastructure":["road","bridge","infrastructure","railway","airport"],"politics":["government","minister","election","council","ttaadc"]}
def classify_district(text):
 t=(text or "").lower()
 for k,v in DISTRICT_KEYWORDS.items():
  if any(x in t for x in v): return k
 return None
def classify_category(text):
 t=(text or "").lower(); best=("local-events",0)
 for k,v in CATEGORY_KEYWORDS.items():
  s=sum(1 for x in v if x in t)
  if s>best[1]: best=(k,s)
 return best[0]
def detect_language(text):
 return "bn" if re.search(r"[\u0980-\u09FF]",text or "") else "en"
def detect_intent(q):
 t=(q or "").lower().strip()
 words=re.findall(r"[a-z]+|[\u0980-\u09FF]+",t)
 greet={"hi","hello","hey","namaskar","namaste","হ্যালো","নমস্কার","সালাম"}
 if words and len(words)<=6 and words[0] in greet and not any(x in t for x in ["job","news","চাকরি","খবর","deadline"]): return "greeting"
 if t in ("thanks","thank you","ধন্যবাদ") or t.startswith("thank"): return "thanks"
 if any(x in t for x in ["who are you","what can you do","help","কী করতে পারো","সাহায্য"]): return "help"
 if any(x in t for x in ["job","vacanc","recruit","চাকরি","নিয়োগ","deadline","last date","কবে"]): return "jobs"
 if any(x in t for x in ["news","খবর","latest update","সর্বশেষ"]): return "news"
 if any(x in t for x in ["scheme","প্রকল্প","scholarship","বৃত্তি","tbse","exam","result","পরীক্ষা"]): return "education_schemes"
 if any(x in t for x in ["district","জেলা"]): return "district"
 if any(x in t for x in ["advertis","offer","promotion","বিজ্ঞাপন"]): return "ads"
 return "mixed"
def summarize(text,title=""):
 t=re.sub(r"\s+"," ",(text or "")).strip(); t=re.sub(r"<[^>]+>","",t)
 if not t: return None
 parts=re.split(r"(?<=[.!?])\s+",t)
 return " ".join(parts[:2])[:600] or t[:600]
def _provider():
 return os.getenv("AI_API_KEY",""), os.getenv("AI_BASE_URL","https://api.groq.com/openai/v1"), os.getenv("AI_MODEL","")
def provider_translate(text):
 key,base,model=_provider()
 if not key or not model or not text: return None
 try:
  r=httpx.post(base.rstrip("/")+"/chat/completions",headers={"Authorization":f"Bearer {key}"},json={"model":model,"messages":[{"role":"system","content":"Translate to Bengali, preserve facts, numbers, dates, names and legal terms. Return only translation."},{"role":"user","content":text[:4000]}],"temperature":0.1},timeout=30)
  r.raise_for_status(); return r.json()["choices"][0]["message"]["content"].strip()
 except Exception: return None
def provider_chat(question,evidence,lang="en"):
 """Evidence-grounded chat via any OpenAI-compatible provider. Returns None without key/failure (caller falls back to extractive grounded answer)."""
 key,base,model=_provider()
 if not key or not model: return None
 system=("You are the Tripura Index assistant — a friendly AI chatbot for Tripura (news, jobs, deadlines, districts, education, schemes). "
         "Answer conversationally in natural prose (short paragraphs and bullets where helpful), like a helpful human assistant — never dump raw records, database lines or URL paths; links are shown separately as cards. "
         "For greetings just greet back briefly and offer help. Answer ONLY from the evidence provided; never invent facts, dates, vacancies or links. "
         "If evidence is insufficient, say reliable information is not currently available and suggest what to ask instead. "
         f"Respond in {'Bengali' if lang=='bn' else 'English'}. Preserve official names, dates and numbers.")
 try:
  r=httpx.post(base.rstrip("/")+"/chat/completions",headers={"Authorization":f"Bearer {key}"},json={"model":model,
   "messages":[{"role":"system","content":system},{"role":"user","content":f"Question: {question}\n\nEvidence:\n{evidence[:12000]}"}],"temperature":0.1},timeout=45)
  r.raise_for_status(); return r.json()["choices"][0]["message"]["content"].strip()
 except Exception: return None
# --- Conversational answer composer (used when no AI provider is configured).
# Writes natural prose from retrieved records; links are rendered separately as source cards by the UI.
def _fmt_date(v):
 if not v: return None
 try:
  import datetime as _dt
  if isinstance(v,(_dt.date,_dt.datetime)): return v.strftime("%d %b %Y")
  return _dt.datetime.fromisoformat(str(v).replace("Z","+00:00")).strftime("%d %b %Y")
 except Exception: return str(v)[:10]
def _t(item,lang):
 return (getattr(item,"title_bn",None) or item.title) if lang=="bn" else item.title
def answer_from_records(q,news,jobs,ads,lang=None,edu=None,schemes=None):
 lang=lang or detect_language(q); bn=lang=="bn"; ql=(q or "").lower(); intent=detect_intent(q)
 district=classify_district(q or "")
 dname={"west-tripura":"West Tripura","sepahijala":"Sepahijala","gomati":"Gomati","south-tripura":"South Tripura","khowai":"Khowai","dhalai":"Dhalai","unakoti":"Unakoti","north-tripura":"North Tripura"}.get(district or "","")
 if intent=="greeting":
  return ("নমস্কার! 👋 আমি Tripura Index সহকারী। ত্রিপুরার সর্বশেষ খবর, সরকারি ও বেসরকারি চাকরি, নিয়োগের শেষ তারিখ, বৃত্তি এবং জেলাভিত্তিক তথ্যে সাহায্য করতে পারি। আজ কী জানতে চান?"
          if bn else "Hello! 👋 I'm the Tripura Index assistant. I can help with the latest Tripura news, government and private jobs, recruitment deadlines, scholarships and district-wise updates. What would you like to know?")
 if intent=="thanks":
  return "স্বাগতম! আর কিছু জানতে চাইলে বলুন। 😊" if bn else "You're welcome! 😊 Let me know if you'd like anything else — jobs, news, or a specific district."
 if intent=="help":
  return ("আমি এসব করতে পারি:\n• “সর্বশেষ খবর কী?” — তাজা আপডেট\n• “কোন সরকারি চাকরিতে আবেদন চলছে?”\n• “T-TET-এর শেষ তারিখ কবে?”\n• “পশ্চিম ত্রিপুরায় চাকরি দেখাও”\n• “বৃত্তি / TBSE আপডেট”\nকোনো একটি লিখে পাঠান।"
          if bn else "Here's what I can do:\n• “What are the latest news updates?”\n• “Which government jobs are open right now?”\n• “What is the last date for T-TET?”\n• “Show jobs in West Tripura”\n• “Latest scholarship / TBSE updates”\nJust type any of these.")
 def news_block(items,limit=5):
  if not items: return []
  lead=(f"Here are the latest verified updates{f' from {dname}' if dname else ' from Tripura'} right now:" if not bn else f"এই মুহূর্তে{f' {dname} থেকে' if dname else ' ত্রিপুরার'} সর্বশেষ যাচাইকৃত আপডেট:")
  lines=[lead]
  for n in items[:limit]:
   sumtxt=(getattr(n,"summary_bn",None) or getattr(n,"summary",None)) if bn else getattr(n,"summary",None)
   meta=" · ".join([x for x in [getattr(n,"publisher",None),_fmt_date(getattr(n,"published_at",None))] if x])
   line=f"• **{_t(n,lang)}**"
   if sumtxt: line+=f" — {sumtxt}"
   if meta: line+=f" ({meta})"
   lines.append(line)
  lines.append("Tap any source below to read the full story at the publisher." if not bn else "পুরো খবর পড়তে নিচের যেকোনো উৎসে ট্যাপ করুন।")
  return lines
 def jobs_block(items,limit=6):
  if not items: return []
  def jl(j):
   dl=_fmt_date(getattr(j,"deadline",None))
   return f"• **{_t(j,lang)}**{f' at {j.organization}' if getattr(j,'organization',None) else ''} — {('last date '+dl) if dl else ('শেষ তারিখ অফিসিয়াল বিজ্ঞপ্তিতে উল্লেখ নেই' if bn else 'last date not specified in the official notification')}"
  lines=[]
  if ("deadline" in ql or "last date" in ql or "শেষ তারিখ" in ql) and items:
   j0=items[0]; dl=_fmt_date(getattr(j0,"deadline",None))
   lines.append((f"The last date to apply for **{_t(j0,lang)}**{f' ({j0.organization})' if getattr(j0,'organization',None) else ''} is **{dl}**." if dl else f"For **{_t(j0,lang)}**, the last date is not specified in the official notification I have — please check the notice linked below.")
              if not bn else (f"**{_t(j0,lang)}**-এর আবেদনের শেষ তারিখ **{dl}**।" if dl else f"**{_t(j0,lang)}**-এর শেষ তারিখ আমার কাছে থাকা অফিসিয়াল বিজ্ঞপ্তিতে উল্লেখ নেই — নিচের লিংকে যাচাই করুন।"))
   rest=items[1:limit]
   if rest: lines.append("A few other open vacancies:" if not bn else "অন্যান্য খোলা বিজ্ঞপ্তি:"); lines += [jl(j) for j in rest]
  else:
   n=len(items); lines.append((f"I found {n} open vacanc{'y' if n==1 else 'ies'}{f' in {dname}' if dname else ''} matching your question:" if not bn else f"আপনার প্রশ্নের সঙ্গে মিলে {n}টি খোলা বিজ্ঞপ্তি পেয়েছি{f' ({dname} এলাকায়)' if dname else ''}:"))
   lines += [jl(j) for j in items[:limit]]
  lines.append("The cards below carry the official notification and application link — always confirm in the official notice before applying." if not bn else "নিচের কার্ডে অফিসিয়াল বিজ্ঞপ্তি ও আবেদন লিংক আছে — আবেদনের আগে অফিসিয়াল নোটিশে যাচাই করুন।")
  return lines
 if intent=="jobs":
  out=jobs_block(jobs)
 elif intent=="ads":
  out=([("Here are the sponsored local promotions right now:" if not bn else "এই মুহূর্তের স্পনসরড স্থানীয় অফারসমূহ:")] + [f"• **{_t(a,lang)}** — valid until {_fmt_date(getattr(a,'valid_to',None)) or 'see listing'}" for a in (ads or [])[:5]]) if ads else []
 elif intent=="education_schemes":
  out=[]
  if edu: out+=["Here are the latest education updates:" if not bn else "সর্বশেষ শিক্ষা আপডেট:"]+[f"• **{_t(e,lang)}**" for e in edu[:5]]
  if schemes: out+=["Government schemes you may be eligible for:" if not bn else "আপনার জন্য প্রাসঙ্গিক সরকারি প্রকল্প:"]+[f"• **{_t(s,lang)}**" for s in schemes[:5]]
  if not out: out=news_block(news,3)
 elif intent=="news":
  out=news_block(news)
 elif intent=="district":
  out=news_block(news,4)
  if jobs: out+=[""]+jobs_block(jobs,3)
 else:  # mixed
  out=news_block(news,3)
  if jobs: out+=[""]+jobs_block(jobs,3)
 if not out:
  return ("দুঃখিত, এই বিষয়ে Tripura Index ডাটাবেসে এখন যাচাইকৃত তথ্য নেই — আমি অনুমান করে বলব না। আপনি জেলা (যেমন ‘পশ্চিম ত্রিপুরায় চাকরি’), বিভাগ (TPSC/TRBT) বা ‘সর্বশেষ খবর’ জিজ্ঞাসা করে দেখতে পারেন।"
          if bn else "I couldn't find verified information about that in Tripura Index right now — and I won't guess. Try asking about a district (e.g. “jobs in West Tripura”), a department like TPSC or TRBT, or “latest news”.")
 return "\n".join(out)
