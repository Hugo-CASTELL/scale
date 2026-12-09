"use client";

import { useFormatter } from "next-intl";

export function useNumberFormat() {
  const f = useFormatter();
  return {
    kcal: (v: number) => f.number(Math.round(v), { maximumFractionDigits: 0 }),
    signed: (v: number) => f.number(Math.round(v), { maximumFractionDigits: 0, signDisplay: "exceptZero" }),
    dec: (v: number, digits = 1) => f.number(v, { maximumFractionDigits: digits }),
    signedDec: (v: number, digits = 1) => f.number(v, { maximumFractionDigits: digits, signDisplay: "exceptZero" }),
  };
}
