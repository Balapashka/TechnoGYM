import { prisma } from "@/lib/prisma";
import { CatalogImport } from "@/components/admin/CatalogImport";
import { UnixPriceSync } from "@/components/admin/UnixPriceSync";

export const dynamic = "force-dynamic";

export default async function AdminImportPage() {
  const categories = await prisma.category.findMany({
    orderBy: { name: "asc" },
    select: { slug: true, name: true },
  });
  return (
    <div className="space-y-12">
      <UnixPriceSync />
      <CatalogImport categories={categories} />
    </div>
  );
}
