import Link from "next/link";
import { parseInline } from "@/lib/articles";

/** Text with [label](/path) internal links (articles, category guides). */
export function InlineText({ text }: { text: string }) {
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
