// Every namespace in both languages: what the root I18nProvider loads until each page loads its own (F21d). Each
// folder is also its own module, `@drop/i18n/messages/<ns>` (package.json `exports`).
import type { Messages } from "./app-config";
import { messages as admin } from "./messages/admin";
import { messages as auth } from "./messages/auth";
import { messages as bidLog } from "./messages/bidLog";
import { messages as bidPricesSheet } from "./messages/bidPricesSheet";
import { messages as claim } from "./messages/claim";
import { messages as claimCallBack } from "./messages/claimCallBack";
import { messages as claimConfirm } from "./messages/claimConfirm";
import { messages as claimStatus } from "./messages/claimStatus";
import { messages as common } from "./messages/common";
import { messages as detail } from "./messages/detail";
import { messages as dropCard } from "./messages/dropCard";
import { messages as dropDetail } from "./messages/dropDetail";
import { messages as drops } from "./messages/drops";
import { messages as fairness } from "./messages/fairness";
import { messages as help } from "./messages/help";
import { messages as home } from "./messages/home";
import { messages as how } from "./messages/how";
import { messages as howItWorks } from "./messages/howItWorks";
import { messages as join } from "./messages/join";
import { messages as limits } from "./messages/limits";
import { messages as live } from "./messages/live";
import { messages as liveRoom } from "./messages/liveRoom";
import { messages as liveRoomEdgeCases } from "./messages/liveRoomEdgeCases";
import { messages as me } from "./messages/me";
import { messages as meSmartButton } from "./messages/meSmartButton";
import { messages as myDrops } from "./messages/myDrops";
import { messages as notFound } from "./messages/notFound";
import { messages as notifications } from "./messages/notifications";
import { messages as placeholder } from "./messages/placeholder";
import { messages as practice } from "./messages/practice";
import { messages as realityCheck } from "./messages/realityCheck";
import { messages as result } from "./messages/result";
import { messages as resultStates } from "./messages/resultStates";
import { messages as session } from "./messages/session";
import { messages as settings } from "./messages/settings";
import { messages as share } from "./messages/share";
import { messages as starter } from "./messages/starter";
import { messages as states } from "./messages/states";
import { messages as story } from "./messages/story";
import { messages as telebirrHandover } from "./messages/telebirrHandover";
import { messages as topup } from "./messages/topup";
import { messages as transactions } from "./messages/transactions";
import { messages as wait } from "./messages/wait";
import { messages as waitingRoom } from "./messages/waitingRoom";
import { messages as wallet } from "./messages/wallet";
import { messages as welcome } from "./messages/welcome";
import { messages as winners } from "./messages/winners";
import type { Locale } from "./provider";

/** A namespace missing here, or an am.json without an en key, fails typecheck. */
const NAMESPACES = {
  admin,
  auth,
  bidLog,
  bidPricesSheet,
  claim,
  claimCallBack,
  claimConfirm,
  claimStatus,
  common,
  detail,
  dropCard,
  dropDetail,
  drops,
  fairness,
  help,
  home,
  how,
  howItWorks,
  join,
  limits,
  live,
  liveRoom,
  liveRoomEdgeCases,
  me,
  meSmartButton,
  myDrops,
  notFound,
  notifications,
  placeholder,
  practice,
  realityCheck,
  result,
  resultStates,
  session,
  settings,
  share,
  starter,
  states,
  story,
  telebirrHandover,
  topup,
  transactions,
  wait,
  waitingRoom,
  wallet,
  welcome,
  winners,
} satisfies { [K in keyof Messages]: Record<Locale, Messages[K]> };

const inLocale = (locale: Locale) =>
  Object.fromEntries(
    Object.entries(NAMESPACES).map(([ns, messages]) => [ns, messages[locale]]),
  ) as Messages;

/** Every namespace's messages, per locale. */
export const ALL_MESSAGES: Record<Locale, Messages> = { am: inLocale("am"), en: inLocale("en") };
