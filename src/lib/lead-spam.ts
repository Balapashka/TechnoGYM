/**
 * Spam check for lead forms (price request, business, contact). Bots fill a
 * form in a fraction of a second, or post to the API without opening it; one
 * wave of them leaves "if you can't reach me, write to WhatsApp/MAX <same
 * number>". A suspicious lead is still stored (marked, status CLOSED) so a real
 * one is never lost, but the manager is not notified about it.
 */

/** A person needs longer than this to type a name and a phone and tick consent. */
export const MIN_FILL_MS = 3000;

const MESSENGER = /(whats\s*app|wh?ats?app|в[оа]тс?ап|ватсап|вацап|\bmax\b|\bмакс\b|мессенджер)/i;

const digits = (s: string) => s.replace(/\D/g, "");

export function leadSpamReason(lead: {
  elapsedMs?: number;
  phone: string;
  comment?: string | null;
}): string | null {
  if (lead.elapsedMs === undefined) return "форма отправлена в обход сайта";
  if (lead.elapsedMs < MIN_FILL_MS) {
    return `форма заполнена за ${(lead.elapsedMs / 1000).toFixed(1)} с`;
  }
  const comment = lead.comment ?? "";
  const phone = digits(lead.phone).slice(-10);
  if (phone.length === 10 && MESSENGER.test(comment) && digits(comment).includes(phone)) {
    return "шаблон спам-рассылки: «пишите в мессенджер» с тем же номером";
  }
  return null;
}

export function spamComment(reason: string, comment?: string | null): string {
  return `⚠️ Похоже на спам (${reason}).${comment ? `\n${comment}` : ""}`;
}

/** Current time; a state initializer for "when the form appeared". */
export function now(): number {
  return Date.now();
}

/** Milliseconds since the form appeared. Called on submit. */
export function elapsedSince(openedAt: number): number {
  return Date.now() - openedAt;
}
