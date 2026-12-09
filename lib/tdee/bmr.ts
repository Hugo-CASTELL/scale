export type Sex = "male" | "female";
export type Equation = "mifflin" | "katch" | "tinsley";

/** Mifflin-St Jeor: 10·kg + 6.25·cm − 5·age + s (s = +5 male, −161 female). */
export function mifflinStJeor(sex: Sex, kg: number, cm: number, age: number): number {
  return 10 * kg + 6.25 * cm - 5 * age + (sex === "male" ? 5 : -161);
}

/** Katch-McArdle (same formula as Cunningham 1991): 370 + 21.6 · lean body mass (kg). bodyFatPct is 0–100. */
export function katchMcArdle(kg: number, bodyFatPct: number): number {
  return 370 + 21.6 * leanMass(kg, bodyFatPct);
}

export function leanMass(kg: number, bodyFatPct: number): number {
  return kg * (1 - bodyFatPct / 100);
}

/** Tinsley et al. 2019, lean-mass equation for resistance-trained people: 25.9 · lean mass (kg) + 284. */
export function tinsley(kg: number, bodyFatPct: number): number {
  return 25.9 * leanMass(kg, bodyFatPct) + 284;
}
