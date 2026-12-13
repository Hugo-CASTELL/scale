"use client";

import Image from "next/image";
import { useState } from "react";
import { BoltIcon, PlateIcon } from "./icons";

/**
 * A food's picture (Open Food Facts' front photo), or a glyph: a plate for a food without one, a
 * bolt for a quick entry. Pictures are shown as they are (already small), not re-encoded.
 */
export function FoodThumb({ imageUrl, quick = false, size = "md" }: { imageUrl?: string | null; quick?: boolean; size?: "md" | "lg" }) {
  const [failed, setFailed] = useState(false);
  const box = size === "lg" ? "size-14 rounded-2xl" : "size-11 rounded-xl";
  if (imageUrl && !failed && !quick) {
    return (
      <span className={`${box} relative flex-none overflow-hidden border border-line bg-white`}>
        <Image src={imageUrl} alt="" fill sizes="56px" unoptimized className="object-contain" onError={() => setFailed(true)} />
      </span>
    );
  }
  return (
    <span aria-hidden="true" className={`${box} flex flex-none items-center justify-center ${quick ? "bg-accent-soft text-accent" : "bg-field text-ink-2"}`}>
      {quick ? <BoltIcon className="size-5" /> : <PlateIcon className="size-5" />}
    </span>
  );
}
