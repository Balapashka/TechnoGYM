import { Suspense } from "react";
import { notFound } from "next/navigation";
import { CatalogShell } from "@/components/shop/CatalogShell";
import {
  getAllProducts,
  getProductsByCategory,
  getCategories,
} from "@/lib/catalog";
import { DEFAULT_LOCALE, categoryName } from "@/i18n/translations";
import Link from "next/link";
import { CATEGORY_TEXT, categoryMeta, categoryStats } from "@/lib/category-seo";
import { InlineText } from "@/components/content/InlineText";
import { forList } from "@/lib/list-product";
import { SITE_URL } from "@/lib/site";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (slug === "all") {
    return {
      title: "Каталог тренажёров Technogym и UNIX Fit — купить в Москве | SPORT LINER",
      description:
        "Каталог тренажёров для дома и фитнес-клубов: беговые дорожки, велотренажёры, эллипсы, гребные и силовые тренажёры. UNIX Fit в наличии, Technogym под заказ. Доставка по Москве и России.",
      alternates: { canonical: "/category/all" },
    };
  }

  // Titles are not reactive, so they use the default locale's category name.
  const categories = await getCategories();
  const dbName = categories.find((c) => c.slug === slug)?.name;
  const name = categoryName(DEFAULT_LOCALE, slug, dbName);
  // Title and description carry live numbers: model count, lowest price, stock.
  const { title, description } = categoryMeta(name, categoryStats(await getProductsByCategory(slug)));
  return { title, description, alternates: { canonical: `/category/${slug}` } };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  if (slug === "all") {
    const products = await getAllProducts();
    return <CategoryLayout slug={null} title="All products" view={products} />;
  }

  const categories = await getCategories();
  const category = categories.find((c) => c.slug === slug);
  if (!category) notFound();

  const products = await getProductsByCategory(slug);
  const name = categoryName(DEFAULT_LOCALE, slug, category.name);
  return (
    <CategoryLayout slug={category.slug} title={category.name} view={products}>
      <CategoryGuide slug={category.slug} name={name} />
    </CategoryLayout>
  );
}

/** Guide text under the grid + breadcrumbs for search engines (Russian, SEO copy). */
function CategoryGuide({ slug, name }: { slug: string; name: string }) {
  const text = CATEGORY_TEXT[slug];
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Главная", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Каталог", item: `${SITE_URL}/category/all` },
      { "@type": "ListItem", position: 3, name, item: `${SITE_URL}/category/${slug}` },
    ],
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs).replace(/</g, "\\u003c") }}
      />
      {text && (
        <section className="container-page border-t border-stone py-12">
          <div className="max-w-3xl">
            <h2 className="text-2xl font-black">{text.heading}</h2>
            {text.paragraphs.map((p, i) => (
              <p key={i} className="mt-4 leading-relaxed text-ink-soft">
                <InlineText text={p} />
              </p>
            ))}
            {text.guide && (
              <p className="mt-6">
                <Link href={text.guide.href} className="font-bold underline">
                  Подробный гид: {text.guide.title} →
                </Link>
              </p>
            )}
          </div>
        </section>
      )}
    </>
  );
}

function CategoryLayout({
  slug,
  title,
  view,
  children,
}: {
  slug: string | null;
  title: string;
  view: Awaited<ReturnType<typeof getAllProducts>>;
  children?: React.ReactNode;
}) {
  return (
    <main className="flex flex-1 flex-col">
      {/* The shell is a client component: it reads the filter state from the
          URL and keeps the header, chips and grid in sync reactively. */}
      <Suspense>
        <CatalogShell slug={slug} fallbackTitle={title} products={forList(view)} />
      </Suspense>
      {children}
    </main>
  );
}
