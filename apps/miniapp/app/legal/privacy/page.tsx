import { readFileSync } from "node:fs";
import { join } from "node:path";
import { WithMessages } from "@drop/i18n";
import { LegalRoute } from "@/features/legal/legal-screen";
import { withoutComments } from "@/features/legal/markdown";
import { PAGE_MESSAGES } from "@/lib/page-messages";

// The owner's text, read when the page is built (the static export writes it into the page): word for word, never
// edited here (F61), without its source comments (never in the page, its source included). The English draft serves
// both languages until the translation comes.
const draft = {
  markdown: withoutComments(
    readFileSync(join(process.cwd(), "content/legal/privacy.en.md"), "utf8"),
  ),
  lang: "en",
} as const;

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.auth}>
      <LegalRoute doc="privacy" texts={{ en: draft, am: draft }} />
    </WithMessages>
  );
}
