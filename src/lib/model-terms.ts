/**
 * Technogym names its models in English, buyers also search in Russian
 * («сгибание ног», «жим от груди»). The Russian name of the exercise goes into
 * the product page's title and under its heading.
 */
const TERMS: [string, string][] = [
  ["Dual Leg Curl / Extension", "сгибание и разгибание ног"],
  ["Dual Abductor / Adductor", "сведение и разведение ног"],
  ["Dual Pectoral / Reverse Fly", "бабочка и обратная бабочка"],
  ["Dual Adjustable Pulley", "двойная блочная рама"],
  ["Standing Leg Curl", "сгибание ног стоя"],
  ["Leg Curl", "сгибание ног"],
  ["Leg Extension", "разгибание ног"],
  ["Linear Leg Press", "жим ногами"],
  ["Leg Press", "жим ногами"],
  ["Incline Chest Press", "жим от груди под углом"],
  ["Wide Chest Press", "жим от груди широким хватом"],
  ["Chest Press", "жим от груди"],
  ["Shoulder Press", "жим на плечи"],
  ["Glute Press", "тренажёр для ягодиц"],
  ["Hip Thrust", "ягодичный мост"],
  ["Rear Kick", "отведение ноги назад"],
  ["Multi Hip", "мышцы бедра и ягодиц"],
  ["Standing Abductor", "отведение ноги стоя"],
  ["Abductor", "разведение ног"],
  ["Adductor", "сведение ног"],
  ["Abdominal Crunch", "тренажёр для пресса"],
  ["Total Abdominal", "тренажёр для пресса"],
  ["Rotary Torso", "скручивания корпуса"],
  ["Lower Back", "разгибание спины"],
  ["Upper Back", "тяга для верха спины"],
  ["Rear Delt Row", "тяга на задние дельты"],
  ["Low Row", "горизонтальная тяга"],
  ["Vertical Traction", "вертикальная тяга"],
  ["Lat Machine", "тяга верхнего блока"],
  ["Pulldown", "вертикальная тяга"],
  ["Pullover", "пуловер"],
  ["Reverse Fly", "обратная бабочка"],
  ["Pectoral", "сведение рук, бабочка"],
  ["Arm Extension", "разгибание рук, трицепс"],
  ["Arm Curl", "сгибание рук, бицепс"],
  ["Biceps", "сгибание рук, бицепс"],
  ["Seated Dip", "отжимания сидя, трицепс"],
  ["Seated Calf", "икры сидя"],
  ["Standing Calf", "икры стоя"],
  ["Calf", "тренажёр для икр"],
  ["Hack Squat", "гакк-приседания"],
  ["Belt Squat", "приседания с поясом"],
  ["Squat Rack", "стойка для приседаний"],
  ["Deadlift", "становая тяга"],
  ["Cable Crossover", "кроссовер"],
  ["Cable Station", "блочная станция"],
  ["Inclined Bench", "наклонная скамья"],
  ["Incline Bench", "наклонная скамья"],
  ["Adjustable Bench", "регулируемая скамья"],
];

/** Russian name of the exercise/equipment for an English model name, or null. */
export function russianTerm(name: string): string | null {
  const n = ` ${name.toLowerCase()} `;
  const hit = TERMS.find(([en]) => n.includes(` ${en.toLowerCase()} `));
  return hit ? hit[1] : null;
}

/** <title> of a product page, without the store name. */
export function productTitle(p: {
  name: string;
  brand: string;
  condition: string;
  priceOnRequest: boolean;
}): string {
  const term = p.brand === "Technogym" ? russianTerm(p.name) : null;
  const notes = [term, p.condition === "used" ? "б/у" : null].filter(Boolean).join(", ");
  return `${p.name}${notes ? ` (${notes})` : ""} — ${
    p.priceOnRequest ? "узнать цену, купить под заказ" : "купить в Москве"
  }`;
}
