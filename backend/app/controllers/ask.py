"""Ask Tripura Index conversational endpoints."""
import datetime
import json
import re

from fastapi import HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy import or_

from .. import models as M
from ..utils.ai import (
    answer_from_records, classify_district, detect_intent, detect_language, provider_chat,
)
from ..utils.auth import decode
from ..utils.helpers import in_district, ser


def tool_news(db, q, dslug, week=False):
    qq = db.query(M.News).filter(M.News.status == "published")
    if dslug:
        f = in_district(db, "news", M.News, dslug)
        if f is not None:
            qq = qq.filter(f)
    if week:
        qq = qq.filter(M.News.published_at >= datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=7))
    if q and len(q) > 3:
        qq = qq.filter(or_(M.News.title.ilike(f"%{q}%"), M.News.summary.ilike(f"%{q}%")))
    return qq.order_by(M.News.published_at.desc().nullslast()).limit(8).all()


def tool_jobs(db, q, dslug, qual=None):
    qq = db.query(M.Job).filter(
        M.Job.status == "published",
        or_(M.Job.deadline == None, M.Job.deadline >= datetime.date.today()),
    )
    if dslug:
        f = in_district(db, "jobs", M.Job, dslug)
        if f is not None:
            qq = qq.filter(f)
    if qual:
        qq = qq.filter(M.Job.qualification.ilike(f"%{qual}%"))
    if q and len(q) > 2:
        terms = [t for t in q.split() if len(t) > 2]
        if terms:
            qq = qq.filter(or_(*[
                or_(M.Job.title.ilike(f"%{t}%"), M.Job.organization.ilike(f"%{t}%"))
                for t in terms
            ]))
    return qq.order_by(M.Job.deadline.asc().nullslast()).limit(8).all()


def run_ask(payload, db):
    q = (payload.get("q") or payload.get("question") or "").strip()
    lang = payload.get("lang") or detect_language(q)
    dslug = classify_district(q)
    intent = detect_intent(q)
    week = "week" in q.lower() or "this week" in q.lower()
    qual = None
    for w in ["graduate", "post graduate", "bachelor", "master", "diploma", "iti", "12th", "madhyamik"]:
        if w in q.lower():
            qual = w
            break
    specific = None
    if payload.get("job_slug"):
        specific = db.query(M.Job).filter_by(slug=payload["job_slug"]).first()
    news = (
        tool_news(db, "", dslug, week) if intent in ("news", "mixed", "district")
        else (tool_news(db, q.split()[0] if q else "", dslug) if intent == "jobs" else [])
    )
    jobs = [specific] if specific else (tool_jobs(db, "", dslug, qual) if intent in ("jobs", "mixed") else [])
    if intent == "jobs" and not specific and len(q) > 10:
        _stop = {
            "which", "what", "is", "the", "are", "for", "in", "tripura", "jobs", "job",
            "open", "available", "show", "latest", "government", "govt", "any", "please",
            "tell", "me", "about", "this", "that", "কী", "আছে",
        }
        _kws = [w for w in re.findall(r"[a-z0-9\-]+", q.lower()) if w not in _stop and len(w) > 2]
        if _kws:
            alt = tool_jobs(db, " ".join(_kws), dslug, qual)
            if alt:
                jobs = alt
    ads = db.query(M.Ad).filter_by(status="approved").limit(5).all() if intent == "ads" else []
    edu = db.query(M.Education).filter_by(status="published").limit(5).all() if intent == "education_schemes" else []
    schemes = db.query(M.Scheme).filter_by(status="published").limit(5).all() if intent == "education_schemes" else []
    sources = []
    for n in news:
        sources.append({
            "type": "news", "title": n.title, "url": f"/news/{n.slug}",
            "meta": f"{n.publisher or ''} · {n.published_at.date() if n.published_at else ''} · {n.source_url}",
        })
    for j in jobs:
        if j:
            sources.append({
                "type": "job", "title": j.title, "url": f"/jobs/{j.slug}",
                "meta": f"{j.organization or ''} · deadline {j.deadline or 'Not specified in official notification'} · last verified {j.last_verified_at.date() if j.last_verified_at else ''} · {j.notification_url or j.apply_url or ''}",
            })
    for a in ads:
        sources.append({"type": "advertisement", "title": a.title, "url": f"/advertisements/{a.slug}", "meta": "Sponsored"})
    for e in edu:
        sources.append({"type": "education", "title": e.title, "url": e.source_url or "/education", "meta": e.organization or ""})
    for s in schemes:
        sources.append({"type": "scheme", "title": s.title, "url": s.official_url or "/schemes", "meta": "Government scheme"})
    evidence = "\n".join([f"[{s['type']}] {s['title']} — {s['url']} — {s['meta']}" for s in sources])
    if specific:
        doc = db.query(M.OfficialDocument).filter_by(job_id=specific.id).first()
        excerpt = doc.text_excerpt if doc else ((specific.evidence or {}).get("text_excerpt") or "")
        evidence += f"\nOfficial notification excerpt for {specific.title}:\n{excerpt[:6000]}"
    ai_answer = provider_chat(q, evidence, lang) if evidence.strip() else None
    answer = ai_answer or answer_from_records(q, news, jobs, ads, lang, edu, schemes)
    return {
        "answer": answer, "sources": sources, "district": dslug, "lang": lang,
        "intent": intent, "provider": bool(ai_answer),
    }


def ask(db, payload, authorization=None):
    res = run_ask(payload, db)
    uid = None
    if authorization and authorization.startswith("Bearer "):
        pay = decode(authorization[7:])
        if pay:
            uid = pay["sub"]
    conv_id = payload.get("conversation_id")
    if uid:
        conv = db.get(M.AiConversation, conv_id) if conv_id else None
        if not conv:
            conv = M.AiConversation(user_id=uid, title=(payload.get("q") or "New conversation")[:80], lang=res["lang"])
            db.add(conv)
            db.flush()
        db.add(M.AiMessage(conversation_id=conv.id, role="user", content=(payload.get("q") or "")[:2000]))
        db.add(M.AiMessage(conversation_id=conv.id, role="assistant", content=res["answer"][:8000], sources=res["sources"]))
        conv_id = conv.id
    db.add(M.Log(
        kind="ai_ask", message=(payload.get("q") or "")[:500],
        meta={"district": res["district"], "lang": res["lang"], "intent": res["intent"]},
    ))
    db.commit()
    return {**res, "conversation_id": conv_id}


def ask_stream(db, payload):
    res = run_ask(payload, db)

    def gen():
        yield "data: " + json.dumps({"sources": res["sources"], "district": res["district"], "lang": res["lang"]}, ensure_ascii=False) + "\n\n"
        for w in re.findall(r"\S+\s*", res["answer"]):
            yield "data: " + json.dumps({"token": w}, ensure_ascii=False) + "\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(gen(), media_type="text/event-stream")


def conversations(db, authorization):
    pay = decode(authorization[7:]) if authorization.startswith("Bearer ") else None
    if not pay:
        raise HTTPException(401)
    convs = db.query(M.AiConversation).filter_by(user_id=pay["sub"]).order_by(M.AiConversation.created_at.desc()).limit(20).all()
    return [
        {
            "id": c.id, "title": c.title, "created_at": c.created_at.isoformat(),
            "messages": [ser(m) for m in db.query(M.AiMessage).filter_by(conversation_id=c.id).order_by(M.AiMessage.created_at).all()],
        }
        for c in convs
    ]
