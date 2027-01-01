import Link from "next/link";
import type { ReactNode } from "react";
import { Flame, Zap } from "lucide-react";
import type { Lang } from "@/lib/i18n";

const topics = [
  { label: "TPSC", bn: "টিপিএসসি", query: "q=TPSC" },
  {
    label: "Tripura Police",
    bn: "ত্রিপুরা পুলিশ",
    query: "category=police-defence&q=Tripura",
  },
  { label: "JRBT Group C/D", bn: "জেআরবিটি গ্রুপ সি/ডি", query: "q=JRBT" },
  { label: "TRBT TET", bn: "টিআরবিটি টেট", query: "q=TET" },
  { label: "Agartala", bn: "আগরতলা", query: "q=Agartala" },
  { label: "Admit Cards", bn: "অ্যাডমিট কার্ড", query: "category=admit-cards" },
  { label: "Results", bn: "ফলাফল", query: "category=results" },
  {
    label: "Walk-ins & Private",
    bn: "ওয়াক-ইন ও বেসরকারি",
    query: "category=private",
    featured: true,
  },
];

/** Curated shortcuts; no fabricated popularity metrics or result counts. */
export default function JobTrending({
  lang = "en",
  className = "",
  icons,
}: {
  lang?: Lang;
  className?: string;
  icons?: { flame?: ReactNode; zap?: ReactNode };
}) {
  const bn = lang === "bn";
  return (
    <nav
      aria-label={
        bn ? "জনপ্রিয় নিয়োগের বিষয়" : "Trending recruitment topics"
      }
      className={`flex flex-wrap items-center gap-2 ${className}`}
    >
      <span className="mr-1 inline-flex items-center gap-2 text-sm font-semibold">
        {icons?.flame ?? (
          <Flame
            size={21}
            className="text-orange-600 dark:text-orange-400"
            aria-hidden
          />
        )}
        {bn ? "ট্রেন্ডিং:" : "Trending:"}
      </span>
      {topics.map((topic) => (
        <Link
          key={topic.query}
          href={`/jobs?${topic.query}#job-listings`}
          className={`inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-offset-2 ${topic.featured ? "bg-teal-50 text-teal-800 hover:bg-teal-100 dark:bg-teal-950 dark:text-teal-200 dark:hover:bg-teal-900" : "bg-blue-50 text-slate-800 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-100 dark:hover:bg-blue-900"}`}
        >
          {topic.featured &&
            (icons?.zap ?? (
              <Zap
                size={13}
                className="fill-orange-500 text-orange-500"
                aria-hidden
              />
            ))}
          {bn ? topic.bn : topic.label}
        </Link>
      ))}
    </nav>
  );
}
