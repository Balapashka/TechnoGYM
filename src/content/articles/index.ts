import { sortArticles, type Article } from "@/lib/articles";
import { article as treadmillGuide } from "./kak-vybrat-begovuyu-dorozhku-dlya-doma";
import { article as bikeGuide } from "./kak-vybrat-velotrenazher-dlya-doma";
import { article as ellipticalGuide } from "./kak-vybrat-ellipticheskiy-trenazher-dlya-doma";

/** Every published article. Add a new file here to publish it. */
export const ARTICLES: Article[] = sortArticles([treadmillGuide, bikeGuide, ellipticalGuide]);

export function getArticle(slug: string): Article | null {
  return ARTICLES.find((a) => a.slug === slug) ?? null;
}
