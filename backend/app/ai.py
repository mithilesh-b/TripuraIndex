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
 t=(q or "").lower()
 if any(x in t for x in ["job","vacanc","recruit","চাকরি","নিয়োগ","deadline","last date","কবে"]): return "jobs"
 if any(x in t for x in ["news","খবর","latest update","সর্বশেষ"]): return "news"
 if any(x in t for x in ["scheme","প্রকল্প","scholarship","বৃত্তি","tbse","exam","result","পরীক্ষা"]): return "education_schemes"
 if any(x in t for x in ["district","জেলা"]): return "district"
 if any(x in t for x in ["advertis","offer","promotion","বিজ্ঞাপন"]): return "ads"
 if any(x in t for x in ["video","youtube","ভিডিও"]): return "videos"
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
 system=("You are Tripura Index assistant. Answer ONLY from the evidence provided. Never invent facts, dates, vacancies or links. "
         "If evidence is insufficient say reliable information is not currently available. Cite source links from evidence. "
         f"Respond in {'Bengali' if lang=='bn' else 'English'}. Preserve official names, dates and numbers.")
 try:
  r=httpx.post(base.rstrip("/")+"/chat/completions",headers={"Authorization":f"Bearer {key}"},json={"model":model,
   "messages":[{"role":"system","content":system},{"role":"user","content":f"Question: {question}\n\nEvidence:\n{evidence[:12000]}"}],"temperature":0.1},timeout=45)
  r.raise_for_status(); return r.json()["choices"][0]["message"]["content"].strip()
 except Exception: return None
# --- Bengali framing templates (UI-authored; record titles/facts themselves stay original) ---
BN_NO_DATA="দুঃখিত, Tripura Index ডাটাবেসে এই বিষয়ে যাচাইকৃত তথ্য এখন নেই। কোনো তথ্য তৈরি করা হয়নি। অনুগ্রহ করে জেলা বা কীওয়ার্ড বদলে আবার চেষ্টা করুন।"
BN_HEAD="যাচাইকৃত Tripura Index রেকর্ড অনুযায়ী:\n"
def answer_from_records(q,news,jobs,ads,lang=None):
 lang=lang or detect_language(q); ql=(q or "").lower(); out=[]
 intent=detect_intent(q)
 def jobline(j): return f"Job: {j.title} at {j.organization or 'organisation not specified'} — deadline: {j.deadline or 'Not specified in official notification'} (last verified {getattr(j,'last_verified_at','')}) — {j.apply_url or j.notification_url or j.source_url or ''}"
 if intent=="jobs" or "job" in ql:
  for j in jobs[:6]: out.append(jobline(j))
 elif intent=="ads":
  for a in ads[:5]: out.append(f"Advertisement (Sponsored): {a.title} — valid to {a.valid_to or 'see listing'} — /advertisements/{a.slug}")
 else:
  for n in news[:5]: out.append(f"News: {n.title} ({n.publisher or 'source'}, {getattr(n,'published_at','') or ''}) — /news/{n.slug}")
  if intent=="mixed" and jobs:
   for j in jobs[:3]: out.append(jobline(j))
 if not out: return BN_NO_DATA if lang=="bn" else "I could not find verified information for this in the Tripura Index database right now. Please check the relevant section or try a different district/keyword. No information has been invented."
 return (BN_HEAD if lang=="bn" else "Based on verified Tripura Index records:\n")+"\n".join(out)
