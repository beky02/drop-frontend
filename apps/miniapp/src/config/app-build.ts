/**
 * This build's number (the owner, 27 Nov 2026): a hand-raised integer, starting at 1, raised by hand only in the
 * release that must force old copies to reload. drop-backend's `/config` `minAppBuild` uses the same numbers: a copy
 * below it reloads (`ConfigGate`).
 */
export const APP_BUILD = 1;
