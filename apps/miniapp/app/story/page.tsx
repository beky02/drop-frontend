import { WithMessages } from "@drop/i18n";
import { StoryRoute } from "@/features/story/story-screen";
import { PAGE_MESSAGES } from "@/lib/page-messages";

export default function Page() {
  return (
    <WithMessages add={PAGE_MESSAGES.story}>
      <StoryRoute />
    </WithMessages>
  );
}
