// Dripmint domain model + product data. Pure module: no React, safe on server and client.

export type GarmentId = "sage-shell-v3" | "liquid-drape-tunic" | "architectural-cargo";
export type DyeId = "russian-green" | "raw-ivory" | "deep-moss" | "mineral-clay";
export type FitId = "relaxed" | "tailored" | "boxy";
export type LengthId = "full" | "cropped";

export interface StudioConfig {
  garment: GarmentId;
  dye: DyeId;
  fit: FitId;
  length: LengthId;
}

export interface Garment {
  id: GarmentId;
  name: string;
  type: string;
  code: string;
  /** finished fabric weight in kg at relaxed fit, full length */
  baseKg: number;
  msmeNode: string;
  priceInr: number;
  lengthLabels: Record<LengthId, string>;
}

export interface Dye {
  id: DyeId;
  name: string;
  hex: string;
  mineral: string;
  /** litres of closed-loop dye liquor per kg of fibre */
  liquorL: number;
  undertones: Undertone[];
}

export interface Fit {
  id: FitId;
  name: string;
  code: string;
  ease: number; // multiplier on fabric usage + silhouette width
}

export type Undertone = "warm" | "cool" | "neutral" | "olive";

export const GARMENTS: Garment[] = [
  {
    id: "sage-shell-v3",
    name: "Sage Shell V3",
    type: "Structured Overshirt",
    code: "SSV3",
    baseKg: 1.0,
    msmeNode: "Tirupur Cluster #04",
    priceInr: 6400,
    lengthLabels: { full: "Long Sleeve", cropped: "Short Sleeve" },
  },
  {
    id: "liquid-drape-tunic",
    name: "Liquid Drape Tunic",
    type: "Fluid Bias Tunic",
    code: "LDT1",
    baseKg: 0.72,
    msmeNode: "Tirupur Cluster #02",
    priceInr: 5200,
    lengthLabels: { full: "Bell Sleeve", cropped: "Cap Sleeve" },
  },
  {
    id: "architectural-cargo",
    name: "Architectural Cargo Trouser",
    type: "Utility Trouser",
    code: "ACT2",
    baseKg: 1.18,
    msmeNode: "Tirupur Cluster #07",
    priceInr: 7200,
    lengthLabels: { full: "Full Hem", cropped: "Cropped Hem" },
  },
];

export const DYES: Dye[] = [
  {
    id: "russian-green",
    name: "Russian Green",
    hex: "#7D946F",
    mineral: "Chlorophyllin · Iron oxide",
    liquorL: 1.2,
    undertones: ["olive", "neutral"],
  },
  {
    id: "raw-ivory",
    name: "Raw Ivory",
    hex: "#F4F1E6",
    mineral: "Undyed · Enzyme washed",
    liquorL: 0.0,
    undertones: ["cool", "neutral"],
  },
  {
    id: "deep-moss",
    name: "Deep Moss",
    hex: "#2C3627",
    mineral: "Indigo · Tannin overdye",
    liquorL: 1.6,
    undertones: ["cool", "olive"],
  },
  {
    id: "mineral-clay",
    name: "Mineral Clay",
    hex: "#B88B72",
    mineral: "Kaolin · Red ochre",
    liquorL: 1.4,
    undertones: ["warm"],
  },
];

export const FITS: Fit[] = [
  { id: "relaxed", name: "Relaxed Drape", code: "RLX", ease: 1.0 },
  { id: "tailored", name: "Tailored Architectural", code: "TLR", ease: 0.9 },
  { id: "boxy", name: "Boxy Street", code: "BXY", ease: 1.1 },
];

export const LENGTH_FACTOR: Record<LengthId, number> = { full: 1, cropped: 0.86 };

// Material constants (per kg of finished fibre)
export const LYOCELL_WATER_L_PER_KG = 10;
export const COTTON_WATER_L_PER_KG = 20000;
export const LYOCELL_CO2_KG = 1.5;
export const COTTON_CO2_KG = 15;

export const DEFAULT_CONFIG: StudioConfig = {
  garment: "sage-shell-v3",
  dye: "russian-green",
  fit: "relaxed",
  length: "full",
};

export const getGarment = (id: GarmentId) => GARMENTS.find((g) => g.id === id) ?? GARMENTS[0];
export const getDye = (id: DyeId) => DYES.find((d) => d.id === id) ?? DYES[0];
export const getFit = (id: FitId) => FITS.find((f) => f.id === id) ?? FITS[0];

export interface StudioMetrics {
  fabricKg: number;
  waterSavedL: number;
  co2SavedKg: number;
  co2ReductionPct: number;
  dyeLiquorL: number;
  msmeNode: string;
  cuttingFileId: string;
  panelCount: number;
}

export function computeStudioMetrics(c: StudioConfig): StudioMetrics {
  const g = getGarment(c.garment);
  const d = getDye(c.dye);
  const f = getFit(c.fit);
  const fabricKg = g.baseKg * f.ease * LENGTH_FACTOR[c.length];
  const waterSavedL = Math.round((COTTON_WATER_L_PER_KG - LYOCELL_WATER_L_PER_KG) * fabricKg);
  const co2SavedKg = (COTTON_CO2_KG - LYOCELL_CO2_KG) * fabricKg;
  const panels: Record<GarmentId, number> = {
    "sage-shell-v3": 14,
    "liquid-drape-tunic": 9,
    "architectural-cargo": 18,
  };
  return {
    fabricKg,
    waterSavedL,
    co2SavedKg,
    // Lifecycle reduction vs. cotton made-to-stock: fibre + eliminated deadstock + avoided bracketing returns.
    co2ReductionPct: 99,
    dyeLiquorL: Math.round(d.liquorL * fabricKg * 100) / 100,
    msmeNode: g.msmeNode,
    cuttingFileId: `DM-${g.code}-${d.hex.slice(1)}-${f.code}-${c.length === "full" ? "F" : "C"}`,
    panelCount: panels[c.garment] - (c.length === "cropped" ? 2 : 0),
  };
}

// ---- Circular Exchange ----
export const MAX_CYCLES = 7;
export function refreshCreditPct(cycle: number): number {
  const c = Math.min(MAX_CYCLES, Math.max(1, Math.round(cycle)));
  // 20% on the first return, +7.5 points per completed cycle, capped at 65%.
  return Math.min(65, 20 + (c - 1) * 7.5);
}

export interface CircularResult {
  creditPct: number;
  creditInr: number;
  cumulativeWaterL: number;
  cumulativeCo2Kg: number;
  fiberIntegrityPct: number;
}

export function computeCircular(garmentId: GarmentId, cycle: number): CircularResult {
  const g = getGarment(garmentId);
  const c = Math.min(MAX_CYCLES, Math.max(1, Math.round(cycle)));
  const creditPct = refreshCreditPct(c);
  const perCycleWater = (COTTON_WATER_L_PER_KG - LYOCELL_WATER_L_PER_KG) * g.baseKg;
  const perCycleCo2 = (COTTON_CO2_KG - LYOCELL_CO2_KG) * g.baseKg;
  return {
    creditPct,
    creditInr: Math.round((g.priceInr * creditPct) / 100),
    cumulativeWaterL: Math.round(perCycleWater * c),
    cumulativeCo2Kg: Math.round(perCycleCo2 * c * 10) / 10,
    fiberIntegrityPct: Math.round((100 - (c - 1) * 0.6) * 10) / 10,
  };
}

export const CYCLE_STAGES: { title: string; body: string }[] = [
  { title: "First Return", body: "Garment arrives at the Tirupur node, is graded, and enzyme-stripped of its first mineral tone." },
  { title: "Re-Dye", body: "Fibres keep full tenacity; a fresh botanic mineral bath gives the yarn a new colour story." },
  { title: "Re-Knit", body: "Yarn is re-spun on closed-loop frames and knit to your new cutting file." },
  { title: "Second Life", body: "Your remix ships within 7 days. The fibre passport logs its fourth ownership hop." },
  { title: "Deep Refresh", body: "Fibres are blended with 8% virgin Lyocell to keep drape identical to day one." },
  { title: "Archival Cycle", body: "Heritage colourways only — Deep Moss and Mineral Clay overdyes for mature fibre." },
  { title: "Final Return", body: "After seven lives the cellulose returns to soil, fully biodegrading within months." },
];

// ---- Social Wardrobe ----
export interface CommunityDesign {
  id: string;
  title: string;
  handle: string;
  remixes: number;
  badge: string;
  config: StudioConfig;
}

export const COMMUNITY: CommunityDesign[] = [
  {
    id: "cd-01",
    title: "Monsoon Shell",
    handle: "@anika.drapes",
    remixes: 1284,
    badge: "19.9kL Saved",
    config: { garment: "sage-shell-v3", dye: "deep-moss", fit: "boxy", length: "full" },
  },
  {
    id: "cd-02",
    title: "Terracotta Flow",
    handle: "@rahulweaves",
    remixes: 942,
    badge: "Cycle 3 Fibre",
    config: { garment: "liquid-drape-tunic", dye: "mineral-clay", fit: "relaxed", length: "full" },
  },
  {
    id: "cd-03",
    title: "Lab Coat Cargo",
    handle: "@iit.tpt.studio",
    remixes: 2310,
    badge: "Zero Deadstock",
    config: { garment: "architectural-cargo", dye: "raw-ivory", fit: "tailored", length: "cropped" },
  },
  {
    id: "cd-04",
    title: "Sage Minimal",
    handle: "@meera.mint",
    remixes: 671,
    badge: "Tirupur #04",
    config: { garment: "sage-shell-v3", dye: "russian-green", fit: "tailored", length: "cropped" },
  },
];

export const NAV_LINKS = [
  { href: "#crisis", label: "The Crisis" },
  { href: "#flow", label: "3-Step Flow" },
  { href: "#studio", label: "Studio" },
  { href: "#lyocell", label: "Lyocell" },
  { href: "#circular", label: "Circular Loop" },
  { href: "#lore", label: "The Lore" },
] as const;

export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

export const formatNum = (n: number) => n.toLocaleString("en-US");
export const formatInr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
