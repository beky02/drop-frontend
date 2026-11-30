// @drop/live/testing — the in-memory fake live server, the message builders and the scripted sequences, for tests
// and F05b's real fake server. Never imported by the main entry (entry.test.ts), so the mini-app never ships it.
export {
  FAKE_LIVE_URL,
  createFakeLive,
  type FakeConnection,
  type FakeLive,
  type FakeLiveOptions,
} from "./fake-live";
export {
  SAMPLE_LADDER_SANTIM,
  SAMPLE_PHASES,
  SAMPLE_PHASES_UNNAMED,
  liveStory,
  type LiveStory,
} from "./samples";
export {
  disconnectScript,
  duplicateScript,
  gapScript,
  silentScript,
  type LiveScript,
  type ScriptStep,
  type SubReply,
} from "./scripts";
export {
  DEMO_EVENTS,
  DEMO_EVENT_CLI_SEQ,
  DEMO_FINAL_S,
  DEMO_HOT_S,
  DEMO_ROOMS,
  DEMO_USER,
  demoEvent,
  demoRoom,
  type DemoEventName,
  type DemoEventOptions,
  type DemoRoom,
  type DemoRoomName,
} from "./demo";
