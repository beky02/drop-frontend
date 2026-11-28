export const createStore = () => ({
  /**
   * The publishable delivery photo of a drop whose winner consents (`deliveryPhotoUrl`, B23c's `photo-consent`, which
   * the mock's claims don't carry a photo for yet): empty in the sample; tests and screens set one (F31a review S1).
   */
  deliveryPhotos: {} as Record<string, string>,
});

export const createCounters = () => ({});
