"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bot,
  Copy,
  ExternalLink,
  History,
  Loader2,
  Send,
  Share2,
  X,
} from "lucide-react";
import Chat01Icon from "@hugeicons/core-free-icons/Chat01Icon";
import { LogoMark } from "./Logo";
import Icon from "./Icon";
import { getToken } from "@/lib/auth";
import { LoadingRegion, SkeletonText } from "./Skeleton";

const API = ((process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:8000' : '')).replace(/\/+$/, ''));
type Msg = { role: string; content: string; sources?: any[] };
export const ASK_EVENT = "ti:open-ask";
export function requestOpenAsk(detail?: {
  job_slug?: string;
  question?: string;
}) {
  try {
    sessionStorage.setItem("ti:ask-open", JSON.stringify(detail || {}));
  } catch {}
  window.dispatchEvent(new CustomEvent(ASK_EVENT, { detail: detail || {} }));
}
/** Link-styled button that opens the global Ask panel (used on job detail etc.). */
export function OpenAskButton({
  jobSlug,
  label,
  className = "",
}: {
  jobSlug?: string;
  label: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => requestOpenAsk(jobSlug ? { job_slug: jobSlug } : {})}
      className={className}
    >
      {label}
    </button>
  );
}

function InlineText({ text }: { text: string }) {
  const parts = text
    .split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|https?:\/\/[^\s]+)/g)
    .filter(Boolean);
  return (
    <>
      {parts.map((p, i) => {
        if (p.startsWith("**") && p.endsWith("**"))
          return <b key={i}>{p.slice(2, -2)}</b>;
        const m = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (m)
          return (
            <a
              key={i}
              href={m[2]}
              target={m[2].startsWith("http") ? "_blank" : undefined}
              rel="noopener"
              className="font-medium text-[var(--accent)] underline underline-offset-2"
              onClick={(e) => e.stopPropagation()}
            >
              {m[1]}
            </a>
          );
        if (p.startsWith("http"))
          return (
            <a
              key={i}
              href={p}
              target="_blank"
              rel="noopener"
              className="font-medium text-[var(--accent)] underline underline-offset-2 break-all"
            >
              {p}
            </a>
          );
        return <span key={i}>{p}</span>;
      })}
    </>
  );
}
function AnswerText({ text }: { text: string }) {
  const blocks: any[] = [];
  let list: any[] = [];
  const flush = () => {
    if (list.length) {
      blocks.push(
        <ul
          key={"l" + blocks.length}
          className="my-1.5 list-disc space-y-1 pl-5"
        >
          {list}
        </ul>,
      );
      list = [];
    }
  };
  text.split("\n").forEach((line, idx) => {
    const t = line.trim();
    if (/^[-•*]\s+/.test(t))
      list.push(
        <li key={idx}>
          <InlineText text={t.replace(/^[-•*]\s+/, "")} />
        </li>,
      );
    else {
      flush();
      if (t)
        blocks.push(
          <p key={idx} className={blocks.length ? "mt-2" : ""}>
            <InlineText text={t} />
          </p>,
        );
    }
  });
  flush();
  return <>{blocks}</>;
}

export default function AskPanel({
  open,
  onOpenChange,
  lang,
  dark = false,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  lang: "en" | "bn";
  dark?: boolean;
}) {
  const bn = lang === "bn";
  const [rendered, setRendered] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [conv, setConv] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const samples = bn
    ? [
        "পশ্চিম ত্রিপুরায় সর্বশেষ খবর কী?",
        "কোন সরকারি চাকরিতে আবেদন চলছে?",
        "স্নাতকদের জন্য কোন চাকরি আছে?",
        "আসন্ন নিয়োগ ডেডলাইনগুলো দেখান",
        "TBSE-এর সর্বশেষ আপডেট কী?",
      ]
    : [
        "What are the latest important news updates in Tripura?",
        "Which government jobs are currently open?",
        "Which vacancies are available for graduates?",
        "Show upcoming recruitment deadlines",
        "What is the latest TBSE update?",
        "Show latest jobs in West Tripura",
      ];

  const openPanel = useCallback(() => onOpenChange(true), [onOpenChange]);
  // History model: the OPEN chat is in-memory only (a refresh starts fresh).
  // Completed chats are saved to a localStorage history list; the panel shows the recent 3.
  const [history, setHistory] = useState<any[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const chatIdRef = useRef<string | null>(null);
  useEffect(() => {
    try {
      sessionStorage.removeItem("ti:ask-conv");
    } catch {}
    try {
      setHistory(JSON.parse(localStorage.getItem("ti:ask-history") || "[]"));
    } catch {}
  }, []);
  useEffect(() => {
    if (busy || !msgs.length || msgs.some((m) => m.content === "…")) return;
    if (!chatIdRef.current) chatIdRef.current = `chat-${Date.now()}`;
    const firstUser = msgs.find((m) => m.role === "user");
    if (!firstUser) return;
    const entry = {
      id: chatIdRef.current,
      title: firstUser.content.slice(0, 70),
      updated_at: Date.now(),
      msgs,
      conv,
    };
    setHistory((prev) => {
      const next = [entry, ...prev.filter((h) => h.id !== entry.id)].slice(
        0,
        10,
      );
      try {
        localStorage.setItem("ti:ask-history", JSON.stringify(next));
      } catch {}
      return next;
    });
  }, [msgs, busy, conv]);
  function loadHistory(entry: any) {
    setMsgs(entry.msgs || []);
    setConv(entry.conv || null);
    chatIdRef.current = entry.id;
    setShowHistory(false);
  }
  function freshChat() {
    setMsgs([]);
    setConv(null);
    chatIdRef.current = null;
    setShowHistory(false);
  }

  // Open via custom event (job pages, /ask-tripura-index redirector) or a queued sessionStorage request.
  useEffect(() => {
    function onAsk(e: any) {
      try {
        sessionStorage.removeItem("ti:ask-open");
      } catch {}
      const detail = e?.detail || {};
      openPanel();
      if (detail?.job_slug) {
        const question =
          detail.question ||
          (bn
            ? `এই নিয়োগ বিজ্ঞপ্তিটি ব্যাখ্যা করুন: /jobs/${detail.job_slug}`
            : `Explain this recruitment notification: /jobs/${detail.job_slug}`);
        // Defer send until panel is mounted/open so streaming state renders inside it.
        setTimeout(() => sendRef.current(question, detail.job_slug), 350);
      } else if (detail?.question) {
        setTimeout(() => sendRef.current(detail.question), 350);
      }
    }
    try {
      const queued = sessionStorage.getItem("ti:ask-open");
      if (queued) {
        sessionStorage.removeItem("ti:ask-open");
        const d = JSON.parse(queued);
        setTimeout(() => onAsk({ detail: d }), 0);
      }
    } catch {}
    window.addEventListener(ASK_EVENT, onAsk);
    return () => window.removeEventListener(ASK_EVENT, onAsk);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bn]);

  useEffect(() => {
    if (open) {
      setRendered(true);
      const t = setTimeout(
        () => inputRef.current?.focus({ preventScroll: true }),
        120,
      );
      document.documentElement.style.overflow = "hidden";
      return () => {
        clearTimeout(t);
        document.documentElement.style.overflow = "";
      };
    }
    const t = setTimeout(() => setRendered(false), 320);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, busy, open]);
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onOpenChange(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  async function send(text?: string, jobSlug?: string) {
    const question = (text || q).trim();
    if (!question || busy) return;
    setQ("");
    setBusy(true);
    setMsgs((m) => [
      ...m,
      { role: "user", content: question },
      { role: "assistant", content: "…" },
    ]);
    const tok = getToken();
    const payload: any = { q: question, lang, conversation_id: conv };
    if (jobSlug) payload.job_slug = jobSlug;
    try {
      const r = await fetch(`${API}/api/ask/stream`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(tok ? { Authorization: "Bearer " + tok } : {}),
        },
        body: JSON.stringify(payload),
      });
      if (!r.ok || !r.body) throw new Error("stream unavailable");
      const reader = r.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      let srcs: any[] = [];
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        dec
          .decode(value)
          .split("\n")
          .forEach((line) => {
            if (!line.startsWith("data:")) return;
            const d = line.slice(5).trim();
            if (d === "[DONE]") return;
            try {
              const j = JSON.parse(d);
              if (j.sources) srcs = j.sources;
              if (j.token) acc += j.token;
            } catch {}
          });
        setMsgs((m) => {
          const c = [...m];
          c[c.length - 1] = {
            role: "assistant",
            content: acc || "…",
            sources: srcs,
          };
          return c;
        });
      }
    } catch {
      try {
        const r = await fetch(`${API}/api/ask`, {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            ...(tok ? { Authorization: "Bearer " + tok } : {}),
          },
          body: JSON.stringify(payload),
        });
        const j = await r.json();
        setConv(j.conversation_id || conv);
        setMsgs((m) => {
          const c = [...m];
          c[c.length - 1] = {
            role: "assistant",
            content: j.answer,
            sources: j.sources,
          };
          return c;
        });
      } catch {
        setMsgs((m) => {
          const c = [...m];
          c[c.length - 1] = {
            role: "assistant",
            content: bn
              ? "সহকারী এখন উপলব্ধ নেই।"
              : "The assistant is unavailable right now. Please browse News, Jobs or Districts.",
          };
          return c;
        });
      }
    }
    setBusy(false);
  }
  const sendRef = useRef(send);
  sendRef.current = send;
  function copy(t: string) {
    navigator.clipboard?.writeText(t);
  }
  function share(t: string) {
    if (navigator.share) navigator.share({ text: t });
    else copy(t);
  }

  if (!rendered) return null;
  return (
    <div
      className="fixed inset-0 z-[80]"
      role="dialog"
      aria-modal="true"
      aria-label={bn ? "ত্রিপুরা ইনডেক্সকে জিজ্ঞাসা করুন" : "Ask Tripura Index"}
    >
      <button
        aria-label={bn ? "বন্ধ করুন" : "Close"}
        onClick={() => onOpenChange(false)}
        className={`absolute inset-0 bg-black/50 ${open ? "opacity-100" : "opacity-0 pointer-events-none"}`}
      />
      <section
        className={`absolute flex flex-col overflow-hidden rounded-[2px] border border-[var(--rule)] bg-[var(--surface)] text-[var(--text-primary)] shadow-none
        inset-x-3 bottom-3 h-[min(620px,calc(100dvh-6rem))]
        sm:inset-x-auto sm:bottom-5 sm:right-5 sm:h-[min(600px,calc(100dvh-6rem))] sm:w-[400px] sm:max-w-[calc(100vw-2.5rem)]
        ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
        aria-hidden={!open}
      >
        <header className="flex items-center gap-3 border-b border-[var(--rule)] px-4 py-3.5 sm:px-5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[2px] border border-[var(--rule)] bg-[var(--surface)]">
            <LogoMark height={26} light={dark} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[15px] font-semibold leading-tight">
              {bn ? "ত্রিপুরা ইনডেক্সকে জিজ্ঞাসা করুন" : "Ask Tripura Index"}
            </h2>
            <p className="truncate text-xs text-[var(--muted)]">
              {bn
                ? "যাচাইকৃত উত্তর · উৎস লিংকসহ"
                : "Verified answers · with source links"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            aria-label={bn ? "চ্যাট ইতিহাস" : "Chat history"}
            title={bn ? "সাম্প্রতিক চ্যাট" : "Recent chats"}
            aria-pressed={showHistory}
            className={`rounded-[2px] p-2 hover:bg-[var(--surface-soft)] hover:text-[var(--accent)] ${showHistory ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-[var(--muted)]"}`}
          >
            <History size={17} />
          </button>
          <button
            ref={closeRef}
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label={bn ? "বন্ধ করুন" : "Close"}
            className="rounded-[2px] p-2 text-[var(--muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--accent)]"
          >
            <X size={19} />
          </button>
        </header>

        <div className="relative flex min-h-0 flex-1 flex-col">
          <div
            className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 py-4 sm:px-5"
            aria-live="polite"
          >
            {!msgs.length ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 px-2 text-center">
                <span className="grid h-14 w-14 place-items-center rounded-[2px] border border-[var(--rule)] bg-[var(--surface)] text-[var(--accent)]">
                  <Bot size={26} />
                </span>
                <p className="text-sm leading-relaxed text-[var(--muted)]">
                  {bn
                    ? "চাকরি, খবর, জেলা বা ডেডলাইন সম্পর্কে জিজ্ঞাসা করুন।"
                    : "Ask about jobs, news, districts or deadlines."}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {msgs.map((m, i) => (
                  <div
                    key={i}
                    className={
                      m.role === "user" ? "flex justify-end" : "flex gap-2.5"
                    }
                  >
                    {m.role !== "user" && (
                      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-[2px] border border-[var(--rule)] bg-[var(--surface)] text-[var(--accent)]">
                        <Bot size={16} />
                      </span>
                    )}
                    <div
                      className={
                        m.role === "user"
                          ? "max-w-[88%] whitespace-pre-line break-words rounded-[2px] bg-[var(--text-primary)] px-4 py-3 text-[14px] leading-relaxed text-[var(--surface)] [overflow-wrap:anywhere]"
                          : "min-w-0 flex-1 whitespace-pre-line break-words rounded-[2px] border border-[var(--rule)] bg-[var(--surface)] px-4 py-3 text-[14px] leading-relaxed [overflow-wrap:anywhere]"
                      }
                    >
                      {m.role === "user" ? (
                        <p>{m.content}</p>
                      ) : busy && m.content === "…" ? (
                        <LoadingRegion
                          label={
                            bn
                              ? "যাচাইকৃত তথ্য খোঁজা হচ্ছে…"
                              : "Searching verified records…"
                          }
                        >
                          <SkeletonText className="min-w-0 py-1" lines={3} />
                        </LoadingRegion>
                      ) : (
                        <AnswerText text={m.content} />
                      )}
                      {m.sources && m.sources.length > 0 && (
                        <div className="mt-3 space-y-1 border-t border-[var(--rule)] pt-3">
                          {m.sources.map((s: any, k: number) => (
                            <a
                              key={k}
                              href={s.url}
                              target={
                                s.url.startsWith("http") ? "_blank" : undefined
                              }
                              rel="noopener"
                              className="flex items-start justify-between gap-2 rounded-[2px] px-1 py-1.5 text-[13px] hover:bg-[var(--surface-soft)]"
                            >
                              <span className="min-w-0">
                                <b className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--accent)]">
                                  {s.type}
                                </b>
                                <span className="block truncate font-medium">
                                  {s.title}
                                </span>
                                <small className="block truncate text-[var(--muted)]">
                                  {s.meta}
                                </small>
                              </span>
                              <ExternalLink
                                size={13}
                                className="mt-0.5 shrink-0 text-[var(--muted)]"
                              />
                            </a>
                          ))}
                        </div>
                      )}
                      {m.role === "assistant" &&
                        m.content.length > 2 &&
                        m.content !== "…" && (
                          <div className="mt-3 flex gap-2">
                            <button
                              type="button"
                              onClick={() => copy(m.content)}
                              className="inline-flex items-center gap-1 rounded-[2px] border border-[var(--rule)] px-2.5 py-1 text-[11px] font-medium hover:border-[var(--accent)] hover:text-[var(--accent)]"
                            >
                              <Copy size={12} />
                              {bn ? "কপি" : "Copy"}
                            </button>
                            <button
                              type="button"
                              onClick={() => share(m.content)}
                              className="inline-flex items-center gap-1 rounded-[2px] border border-[var(--rule)] px-2.5 py-1 text-[11px] font-medium hover:border-[var(--accent)] hover:text-[var(--accent)]"
                            >
                              <Share2 size={12} />
                              {bn ? "শেয়ার" : "Share"}
                            </button>
                          </div>
                        )}
                    </div>
                  </div>
                ))}
                {busy && (
                  <p className="flex items-center gap-2 pl-10 text-xs text-[var(--muted)]">
                    <Loader2 size={13} className="animate-spin" />
                    {bn ? "খুঁজছি…" : "Searching verified records…"}
                  </p>
                )}
                <div ref={bottomRef} />
              </div>
            )}
          </div>

          {showHistory && (
            <div
              className="absolute inset-0 z-10 flex flex-col bg-[var(--surface)]"
              role="region"
              aria-label={bn ? "চ্যাট ইতিহাস" : "Chat history"}
            >
              <div className="flex items-center justify-between px-4 pt-4 sm:px-5">
                <h3 className="text-sm font-semibold">
                  {bn ? "সাম্প্রতিক চ্যাট" : "Recent chats"}
                </h3>
                <span className="text-[11px] text-[var(--muted)]">
                  {Math.min(3, history.length)} / 3
                </span>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-3 sm:px-5">
                {history.length ? (
                  history.slice(0, 3).map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => loadHistory(entry)}
                      className="mb-2.5 w-full rounded-[2px] border border-[var(--rule)] bg-[var(--surface)] p-3 text-left hover:border-[var(--accent)]"
                    >
                      <span className="block truncate text-sm font-semibold">
                        {entry.title}
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-[var(--muted)]">
                        {entry.msgs?.[entry.msgs.length - 1]?.content || ""}
                      </span>
                      <span className="mt-1 block text-[11px] text-[var(--muted)]">
                        {new Date(entry.updated_at).toLocaleString(
                          bn ? "bn-IN" : "en-IN",
                          {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          },
                        )}{" "}
                        · {entry.msgs?.length || 0} {bn ? "বার্তা" : "messages"}
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="px-1 pt-2 text-sm text-[var(--muted)]">
                    {bn
                      ? "এখনো কোনো চ্যাট নেই। প্রশ্ন করলেই এখানে দেখাবে।"
                      : "No chats yet. Your conversations will appear here."}
                  </p>
                )}
              </div>
              <div className="px-4 pb-4 sm:px-5">
                <button
                  type="button"
                  onClick={freshChat}
                  className="w-full rounded-[2px] border border-[var(--rule)] bg-[var(--surface)] py-2.5 text-sm font-semibold text-[var(--accent)] hover:border-[var(--accent)]"
                >
                  + {bn ? "নতুন চ্যাট" : "New conversation"}
                </button>
              </div>
            </div>
          )}
        </div>

        {!msgs.length && !showHistory && (
          <div
            className="flex gap-2 overflow-x-auto px-4 pb-3 sm:flex-wrap sm:overflow-x-visible sm:px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            aria-label={bn ? "প্রস্তাবিত প্রশ্ন" : "Suggested questions"}
          >
            {samples.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => send(s)}
                className="shrink-0 whitespace-nowrap rounded-[2px] border border-[var(--rule)] px-3.5 py-1.5 text-[13px] font-medium hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className="border-t border-[var(--rule)] px-3 pt-3 sm:px-4"
          style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
        >
          <div className="flex items-center gap-2 rounded-[2px] border border-[var(--rule)] bg-[var(--surface)] p-1.5 pl-4 focus-within:border-[var(--accent)]">
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={
                bn ? "জিজ্ঞাসা করুন…" : "Ask anything about Tripura…"
              }
              aria-label={bn ? "প্রশ্ন লিখুন" : "Type your question"}
              className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-[var(--muted)]"
            />
            <button
              type="submit"
              disabled={busy || !q.trim()}
              aria-label={bn ? "পাঠান" : "Send"}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-[2px] bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {busy ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <Send size={17} />
              )}
            </button>
          </div>
          <p className="mt-2 px-1 text-[11px] leading-relaxed text-[var(--muted)]">
            {bn
              ? "উত্তর প্রকাশিত রেকর্ড থেকে আসে। আবেদনের আগে অফিসিয়াল বিজ্ঞপ্তি যাচাই করুন।"
              : "Answers use published records only. Confirm in the official notification before applying."}{" "}
            <Link
              href="/editorial-policy"
              onClick={() => onOpenChange(false)}
              className="font-medium text-[var(--accent)] hover:underline"
            >
              {bn ? "পদ্ধতি" : "Methodology"}
            </Link>
          </p>
        </form>
      </section>
    </div>
  );
}

export function AskTrigger({
  compact = false,
  label,
}: {
  compact?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={() => requestOpenAsk({})}
      aria-label={label}
      title={label}
      className="ask-trigger fixed bottom-20 right-4 z-[60] inline-flex items-center gap-2 p-3 text-sm font-semibold sm:bottom-6 sm:right-6"
    >
      <Icon icon={Chat01Icon} size={18} />
      {compact ? null : (
        <span className="hidden min-[1660px]:inline">{label}</span>
      )}
    </button>
  );
}
