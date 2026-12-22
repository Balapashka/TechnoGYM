import Link from "next/link";
import type { Metadata } from "next";
import { ARTICLES } from "@/content/articles";
import { formatArticleDate, readingMinutes } from "@/lib/articles";

export const metadata: Metadata = {
  title: "Статьи о тренажёрах: как выбрать и тренироваться | SPORT LINER",
  description:
    "Советы по выбору беговых дорожек, велотренажёров и силового оборудования для дома и зала от магазина SPORT LINER.",
  alternates: { canonical: "/blog" },
};

/** /blog — article list, newest first. */
export default function BlogPage() {
  return (
    <main className="container-page py-12">
      <p className="text-xs font-bold uppercase tracking-widest text-ink-soft">SPORT LINER</p>
      <h1 className="mt-2 text-4xl font-black uppercase">Статьи</h1>
      <p className="mt-3 max-w-2xl text-ink-soft">
        Как выбрать тренажёр для дома или зала, на что смотреть в характеристиках и как не переплатить.
      </p>
      <ul className="mt-10 grid gap-6 md:grid-cols-2">
        {ARTICLES.map((a) => (
          <li key={a.slug}>
            <Link
              href={`/blog/${a.slug}`}
              className="hover-lift block h-full rounded-2xl border border-stone p-6"
            >
              <p className="text-xs text-ink-soft">
                {formatArticleDate(a.published)} · {readingMinutes(a)} мин чтения
              </p>
              <h2 className="mt-2 text-xl font-black">{a.title}</h2>
              <p className="mt-3 text-sm text-ink-soft">{a.lead}</p>
              <span className="mt-4 inline-block text-sm font-bold underline">Читать</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
