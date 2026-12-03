// The prize at the top of H4 and H6 (E1Confirm, E3Status): the product's photo on its tile, its name, and a line under it
// ("Your prize" on H4; the recipient and the masked number on H6). H4's card is grey with a 56 px tile, H6's white with
// a 52 px one (the boards). The photo is decorative: the name is beside it.
import type { Schemas } from "@drop/api";
import { Photo, safePhoto } from "@drop/ui/kit";

export function ClaimPrize({
  drop,
  line,
  tone,
}: {
  drop: Schemas["DropDetail"];
  line: string;
  tone: "grey" | "white";
}) {
  const photo = safePhoto(drop.product.imageSmall ?? drop.product.image);
  const grey = tone === "grey";
  return (
    <div
      className={`flex items-center gap-s-5 rounded-v2-card p-s-5 ${grey ? "bg-line-soft" : "bg-white"}`}
    >
      <div
        aria-hidden="true"
        className={`flex shrink-0 items-center justify-center overflow-hidden rounded-md ${
          grey ? "size-14 bg-white" : "size-13 bg-line-soft"
        }`}
      >
        {photo ? <Photo src={photo} alt="" className="size-full object-contain" /> : null}
      </div>
      <div className="min-w-0">
        <p className="text-v2-body font-bold break-words text-text">{drop.product.name}</p>
        <p className="text-caption break-words text-text-3">{line}</p>
      </div>
    </div>
  );
}
