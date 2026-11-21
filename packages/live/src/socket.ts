// The part of the browser's WebSocket the live client uses, so tests (and F05b's Node runs) can hand it another.

export type LiveSocket = Pick<
  WebSocket,
  "readyState" | "send" | "close" | "onopen" | "onmessage" | "onclose" | "onerror"
>;

export type LiveSocketConstructor = new (url: string) => LiveSocket;

/** `WebSocket.OPEN`: the constant, not the global (which a test environment may not have). */
export const SOCKET_OPEN = 1;
