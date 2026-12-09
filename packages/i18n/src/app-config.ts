// Typed copy: use-intl checks every key against the English messages and `useLocale()` returns a `Locale`.
// Imported for its types by index.ts, so every app that imports @drop/i18n gets the same checks. `Messages` is every
// namespace folder's `en.json` (F21b): a new folder adds its line here, and nothing else types it.
import type admin from "./messages/admin/en.json";
import type auth from "./messages/auth/en.json";
import type bidLog from "./messages/bidLog/en.json";
import type bidPricesSheet from "./messages/bidPricesSheet/en.json";
import type claim from "./messages/claim/en.json";
import type claimCallBack from "./messages/claimCallBack/en.json";
import type claimConfirm from "./messages/claimConfirm/en.json";
import type claimStatus from "./messages/claimStatus/en.json";
import type common from "./messages/common/en.json";
import type detail from "./messages/detail/en.json";
import type dropCard from "./messages/dropCard/en.json";
import type dropDetail from "./messages/dropDetail/en.json";
import type dropMore from "./messages/dropMore/en.json";
import type drops from "./messages/drops/en.json";
import type fairness from "./messages/fairness/en.json";
import type help from "./messages/help/en.json";
import type home from "./messages/home/en.json";
import type howItWorks from "./messages/howItWorks/en.json";
import type join from "./messages/join/en.json";
import type limits from "./messages/limits/en.json";
import type live from "./messages/live/en.json";
import type liveRoom from "./messages/liveRoom/en.json";
import type liveRoomEdgeCases from "./messages/liveRoomEdgeCases/en.json";
import type me from "./messages/me/en.json";
import type meSmartButton from "./messages/meSmartButton/en.json";
import type myDrops from "./messages/myDrops/en.json";
import type notFound from "./messages/notFound/en.json";
import type notifications from "./messages/notifications/en.json";
import type placeholder from "./messages/placeholder/en.json";
import type practice from "./messages/practice/en.json";
import type realityCheck from "./messages/realityCheck/en.json";
import type result from "./messages/result/en.json";
import type resultStates from "./messages/resultStates/en.json";
import type session from "./messages/session/en.json";
import type settings from "./messages/settings/en.json";
import type share from "./messages/share/en.json";
import type starter from "./messages/starter/en.json";
import type states from "./messages/states/en.json";
import type story from "./messages/story/en.json";
import type telebirrHandover from "./messages/telebirrHandover/en.json";
import type topup from "./messages/topup/en.json";
import type transactions from "./messages/transactions/en.json";
import type wait from "./messages/wait/en.json";
import type waitingRoom from "./messages/waitingRoom/en.json";
import type wallet from "./messages/wallet/en.json";
import type welcome from "./messages/welcome/en.json";
import type winner from "./messages/winner/en.json";
import type winners from "./messages/winners/en.json";
import type { Locale } from "./provider";

/** Every namespace's English messages: the shape every locale's messages have. */
export type Messages = {
  admin: typeof admin;
  auth: typeof auth;
  bidLog: typeof bidLog;
  bidPricesSheet: typeof bidPricesSheet;
  claim: typeof claim;
  claimCallBack: typeof claimCallBack;
  claimConfirm: typeof claimConfirm;
  claimStatus: typeof claimStatus;
  common: typeof common;
  detail: typeof detail;
  dropCard: typeof dropCard;
  dropDetail: typeof dropDetail;
  dropMore: typeof dropMore;
  drops: typeof drops;
  fairness: typeof fairness;
  help: typeof help;
  home: typeof home;
  howItWorks: typeof howItWorks;
  join: typeof join;
  limits: typeof limits;
  live: typeof live;
  liveRoom: typeof liveRoom;
  liveRoomEdgeCases: typeof liveRoomEdgeCases;
  me: typeof me;
  meSmartButton: typeof meSmartButton;
  myDrops: typeof myDrops;
  notFound: typeof notFound;
  notifications: typeof notifications;
  placeholder: typeof placeholder;
  practice: typeof practice;
  realityCheck: typeof realityCheck;
  result: typeof result;
  resultStates: typeof resultStates;
  session: typeof session;
  settings: typeof settings;
  share: typeof share;
  starter: typeof starter;
  states: typeof states;
  story: typeof story;
  telebirrHandover: typeof telebirrHandover;
  topup: typeof topup;
  transactions: typeof transactions;
  wait: typeof wait;
  waitingRoom: typeof waitingRoom;
  wallet: typeof wallet;
  welcome: typeof welcome;
  winner: typeof winner;
  winners: typeof winners;
};

declare module "use-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: Messages;
  }
}
