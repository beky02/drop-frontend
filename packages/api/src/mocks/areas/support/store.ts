// The support cases opened so far.

export const createStore = () => ({
  supportCases: [] as { caseId: string; body: unknown }[],
});

/** The cases opened so far (their `caseId`s). */
export const createCounters = () => ({ case: 0 });
