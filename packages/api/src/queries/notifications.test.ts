// The notifications area's queries, one sample row each (F22b): test-kit.ts makes the abort and path tests from them.
import * as notifications from "./notifications";
import { describeQueries } from "./test-kit";

describeQueries("notifications", notifications, {
  notificationsPagesQuery: (api) => notifications.notificationsPagesQuery(api, "unread"),
});
