/**
 * Search-engine copy for category pages: the <title>/description built from
 * the live catalog (model count, lowest price, how many are in stock) and a
 * short guide text shown under the product grid. Pure — tested.
 */

export type CategoryStats = {
  count: number;
  /** Lowest public price in kopeks; null when every model is price-on-request. */
  minPriceCents: number | null;
  inStock: number;
  brands: string[];
};

type Priced = { priceCents: number; inStock: boolean; brand: string };

export function categoryStats(products: Priced[]): CategoryStats {
  const prices = products.map((p) => p.priceCents).filter((c) => c > 0);
  const brands = [...new Set(products.map((p) => p.brand).filter(Boolean))].sort();
  return {
    count: products.length,
    minPriceCents: prices.length ? Math.min(...prices) : null,
    inStock: products.filter((p) => p.inStock).length,
    brands,
  };
}

/** 1 модель, 2 модели, 5 моделей. */
export function modelsWord(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return "модель";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "модели";
  return "моделей";
}

function rub(cents: number): string {
  return `${Math.round(cents / 100).toLocaleString("ru-RU").replace(/\u00a0/g, " ")} ₽`;
}

export function categoryMeta(name: string, s: CategoryStats): { title: string; description: string } {
  const from = s.minPriceCents ? ` от ${rub(s.minPriceCents)}` : "";
  const title = s.count
    ? `${name} — купить в Москве: ${s.count} ${modelsWord(s.count)}${from} | SPORT LINER`
    : `${name} — купить в Москве | SPORT LINER`;
  const brands = s.brands.length ? ` ${s.brands.join(" и ")}` : "";
  const count = s.count ? `: ${s.count} ${modelsWord(s.count)}${from}` : "";
  const stock = s.inStock ? `, ${s.inStock} в наличии в Москве` : "";
  return {
    title,
    description: `${name}${brands} для дома и фитнес-клуба${count}${stock}. Доставка по Москве и России, гарантия, помощь в выборе.`,
  };
}

export type CategoryText = {
  heading: string;
  paragraphs: string[];
  /** Related article, shown as a link. */
  guide?: { href: string; title: string };
};

/** Guide text under the grid. Paragraphs may hold [text](/path) links. */
export const CATEGORY_TEXT: Record<string, CategoryText> = {
  treadmills: {
    heading: "Как выбрать беговую дорожку",
    paragraphs: [
      "Беговые дорожки в каталоге SPORT LINER — от компактных складных моделей для ходьбы дома до профессиональных дорожек для фитнес-клубов. Домашние дорожки UNIX Fit большей частью в наличии в Москве, коммерческие модели Technogym поставляются под заказ из Италии.",
      "Главное при выборе — максимальный вес пользователя с запасом 15–20 кг, ширина бегового полотна (для бега — от 45 см), максимальная скорость (для бега — от 12 км/ч) и амортизация, которая бережёт суставы. Для небольшой квартиры удобна складная модель.",
    ],
    guide: { href: "/blog/kak-vybrat-begovuyu-dorozhku-dlya-doma", title: "Как выбрать беговую дорожку для дома: 7 параметров" },
  },
  bikes: {
    heading: "Как выбрать велотренажёр",
    paragraphs: [
      "В каталоге — вертикальные и горизонтальные велотренажёры, спин-байки для интенсивных тренировок и аэробайки. Модели UNIX Fit для дома в основном в наличии в Москве, велотренажёры Technogym для клубов — под заказ.",
      "Для спокойных домашних тренировок подойдёт вертикальный магнитный велотренажёр, для спины и суставов удобнее горизонтальный (с опорой для спины), а для интервальных тренировок и сайкла — спин-байк с тяжёлым маховиком. Обращайте внимание на максимальный вес пользователя и тип нагрузки: магнитная работает тише всего.",
    ],
    guide: { href: "/blog/kak-vybrat-velotrenazher-dlya-doma", title: "Как выбрать велотренажёр для дома" },
  },
  ellipticals: {
    heading: "Как выбрать эллиптический тренажёр",
    paragraphs: [
      "Эллиптический тренажёр нагружает одновременно ноги, руки и корпус и при этом почти не даёт ударной нагрузки на колени — поэтому его выбирают для похудения и восстановления. В каталоге — домашние модели UNIX Fit и профессиональные эллипсы Technogym.",
      "Важнее всего длина шага: для роста до 170 см достаточно 35–40 см, для более высоких — от 45 см. Также смотрите на вес маховика (тяжелее — плавнее ход), систему нагрузки и максимальный вес пользователя.",
    ],
    guide: { href: "/blog/kak-vybrat-ellipticheskiy-trenazher-dlya-doma", title: "Как выбрать эллиптический тренажёр для дома" },
  },
  rowers: {
    heading: "Как выбрать гребной тренажёр",
    paragraphs: [
      "Гребной тренажёр задействует до 80% мышц тела и даёт хорошую кардионагрузку без ударов по суставам. В каталоге — воздушные, магнитные и комбинированные гребные тренажёры UNIX Fit и модель Technogym.",
      "Воздушное сопротивление ближе всего к настоящей гребле и само растёт с интенсивностью, магнитное — тише и подходит для квартиры. Проверьте длину направляющей (для роста выше 185 см она должна быть длиннее) и возможность сложить тренажёр для хранения.",
    ],
  },
  strength: {
    heading: "Силовые тренажёры для зала и дома",
    paragraphs: [
      "Раздел объединяет блочные тренажёры с весовым стеком, тренажёры на свободных весах, многофункциональные станции и машины Смита. Основная часть — профессиональное [оборудование Technogym](/brand/technogym) для фитнес-клубов под заказ из Италии, домашние станции UNIX Fit — в наличии.",
      "Для дома удобнее всего многофункциональная станция или машина Смита: они заменяют несколько тренажёров на небольшой площади. Для зала подбирайте линейку тренажёров по зонам тренировки — мы поможем составить комплект и рассчитать стоимость поставки: [оставьте заявку](/business).",
    ],
  },
  benches: {
    heading: "Силовые скамьи",
    paragraphs: [
      "Скамья — основа домашнего силового уголка: на ней делают жимы, тяги, упражнения на пресс и спину. В каталоге — регулируемые и плоские скамьи, скамьи со стойками и гиперэкстензии.",
      "Выбирайте по максимальной нагрузке (вес тела плюс снаряд), числу положений спинки и сиденья и устойчивости рамы. Если планируете жим со штангой — нужна скамья со стойками или отдельная силовая рама.",
    ],
  },
};
