import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ARTICLES, getArticle } from "@/content/articles";
import { formatArticleDate, parseInline, readingMinutes, type ArticleBlock } from "@/lib/articles";
import { getProductBySlug, type ProductDTO } from "@/lib/catalog";
import { ProductCard } from "@/components/shop/ProductCard";
import { SITE_URL } from "@/lib/site";
import { BRAND_NAME } from "@/lib/brand";

// Product cards show live prices and stock, so render per request.
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = getArticle(slug);
  if (!article) return { title: "Статья не найдена — SPORT LINER" };
  return {
    title: `${article.title} | SPORT LINER`,
    description: article.description,
    alternates: { canonical: `/blog/${article.slug}` },
    openGraph: {
      type: "article",
      title: article.title,
      description: article.description,
      url: `/blog/${article.slug}`,
      publishedTime: article.published,
      modifiedTime: article.updated ?? article.published,
    },
  };
}

function Inline({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((s, i) =>
        s.href ? (
          <Link key={i} href={s.href} className="font-semibold underline">
            {s.text}
          </Link>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </>
  );
}

function Block({ block, products }: { block: ArticleBlock; products: Map<string, ProductDTO> }) {
  switch (block.t) {
    case "h2":
      return <h2 className="mt-10 text-2xl font-black">{block.text}</h2>;
    case "p":
      return (
        <p className="mt-4 leading-relaxed">
          <Inline text={block.text} />
        </p>
      );
    case "ul":
      return (
        <ul className="mt-4 list-disc space-y-2 pl-6 leading-relaxed">
          {block.items.map((item, i) => (
            <li key={i}>
              <Inline text={item} />
            </li>
          ))}
        </ul>
      );
    case "note":
      return (
        <p className="mt-6 rounded-2xl bg-mist p-5 leading-relaxed">
          <Inline text={block.text} />
        </p>
      );
    case "products": {
      const list = block.slugs.map((s) => products.get(s)).filter((p): p is ProductDTO => Boolean(p));
      if (list.length === 0) return null;
      return (
        <section className="mt-10">
          {block.title && <h3 className="text-lg font-black uppercase">{block.title}</h3>}
          <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-3">
            {list.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      );
    }
  }
}

/** /blog/[slug] — one article with live product picks. */
export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = getArticle(slug);
  if (!article) notFound();

  const slugs = article.blocks.flatMap((b) => (b.t === "products" ? b.slugs : []));
  const found = await Promise.all(slugs.map((s) => getProductBySlug(s)));
  const products = new Map(found.filter((p): p is ProductDTO => Boolean(p)).map((p) => [p.slug, p]));
  const others = ARTICLES.filter((a) => a.slug !== article.slug).slice(0, 3);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: article.title,
      description: article.description,
      datePublished: article.published,
      dateModified: article.updated ?? article.published,
      mainEntityOfPage: `${SITE_URL}/blog/${article.slug}`,
      author: { "@type": "Organization", name: BRAND_NAME },
      publisher: { "@type": "Organization", name: BRAND_NAME, url: SITE_URL },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Главная", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Статьи", item: `${SITE_URL}/blog` },
        { "@type": "ListItem", position: 3, name: article.title, item: `${SITE_URL}/blog/${article.slug}` },
      ],
    },
  ];

  return (
    <main className="container-page py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <nav aria-label="Навигация" className="text-xs text-ink-soft">
        <Link href="/" className="underline">Главная</Link> / <Link href="/blog" className="underline">Статьи</Link>
      </nav>
      <article className="mx-auto mt-6 max-w-3xl">
        <h1 className="text-3xl font-black md:text-4xl">{article.title}</h1>
        <p className="mt-3 text-xs text-ink-soft">
          {formatArticleDate(article.published)} · {readingMinutes(article)} мин чтения
        </p>
        <p className="mt-6 text-lg leading-relaxed text-ink-soft">{article.lead}</p>
        {article.blocks.map((block, i) => (
          <Block key={i} block={block} products={products} />
        ))}
      </article>
      {others.length > 0 && (
        <aside className="mx-auto mt-16 max-w-3xl border-t border-stone pt-8">
          <h2 className="text-lg font-black uppercase">Ещё статьи</h2>
          <ul className="mt-4 space-y-2">
            {others.map((a) => (
              <li key={a.slug}>
                <Link href={`/blog/${a.slug}`} className="underline">{a.title}</Link>
              </li>
            ))}
          </ul>
        </aside>
      )}
    </main>
  );
}
