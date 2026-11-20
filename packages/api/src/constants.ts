// Constants the app needs in every build. `MOCK_BASE_URL` is here, not in ./mocks, so the mini-app can pick its
// base URL without importing the mocks: in a live build the mock branch is dead code and the string is dropped.

/** The mock API's base URL. `.test` never resolves: a request that escapes the mock fails as NETWORK. */
export const MOCK_BASE_URL = "https://api.drop.test/v1";
