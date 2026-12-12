"use client";

import { useTranslations } from "next-intl";
import { useId, useOptimistic, useTransition } from "react";
import { UNIT_SYSTEMS, type UnitSystem } from "@/lib/tdee/units";
import { setUnitAction } from "@/lib/users/actions";
import { useDeviceUnit } from "./useUnitPreference";

/**
 * The kg/lb preference: a setting, rarely changed, so it lives in the menus rather than in the forms.
 * Signed in, it is saved on the account; signed out, on this device.
 */
export function UnitSetting({ account }: { account: { unit: UnitSystem | null } | null }) {
  return account ? <AccountUnit unit={account.unit} /> : <DeviceUnit />;
}

function AccountUnit({ unit }: { unit: UnitSystem | null }) {
  const [optimistic, setOptimistic] = useOptimistic(unit);
  const [, startTransition] = useTransition();
  const choose = (next: UnitSystem) =>
    startTransition(async () => {
      setOptimistic(next);
      await setUnitAction(next);
    });
  return <UnitRadios value={optimistic} onChange={choose} />;
}

function DeviceUnit() {
  const t = useTranslations("Common");
  const [unit, setUnit] = useDeviceUnit();
  return <UnitRadios value={unit} onChange={setUnit} hint={t("settingsHint")} />;
}

function UnitRadios({ value, onChange, hint }: { value: UnitSystem | null; onChange: (u: UnitSystem) => void; hint?: string }) {
  const t = useTranslations("Auth.units");
  const name = useId();
  return (
    <div>
      <div role="radiogroup" aria-labelledby={`${name}-label`} aria-describedby={hint ? `${name}-hint` : undefined} className="flex items-center justify-between gap-3">
        <span id={`${name}-label`} className="caps text-ink-2">
          {t("legend")}
        </span>
        <span className="flex gap-1.5">
          {UNIT_SYSTEMS.map((u) => (
            <label key={u} className="chip min-h-9 px-3.5 py-1 text-sm">
              <input type="radio" name={name} value={u} checked={value === u} onChange={() => onChange(u)} className="sr-only" />
              {t(u)}
            </label>
          ))}
        </span>
      </div>
      {hint && (
        <p id={`${name}-hint`} className="mt-1.5 text-xs text-ink-2">
          {hint}
        </p>
      )}
    </div>
  );
}
