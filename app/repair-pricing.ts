export const REPAIR_LABOR_FEE = 300;

export type DeviceCategory = "phone" | "laptop" | "desktop" | "other";

type PriceRange = { min: number; max: number };

const referencePartPrices: Record<DeviceCategory, Record<string, PriceRange>> = {
  phone: {
    screen: { min: 1200, max: 3500 }, battery: { min: 700, max: 1600 }, charging: { min: 700, max: 1800 },
    audio: { min: 600, max: 1500 }, camera: { min: 1000, max: 3200 }, other: { min: 500, max: 1800 },
  },
  laptop: {
    power: { min: 900, max: 2800 }, display: { min: 2200, max: 5200 }, keyboard: { min: 900, max: 2400 },
    heat: { min: 500, max: 1400 }, charging: { min: 800, max: 2200 }, other: { min: 700, max: 2500 },
  },
  desktop: {
    power: { min: 800, max: 2500 }, crash: { min: 600, max: 2200 }, slow: { min: 500, max: 1800 },
    heat: { min: 500, max: 1500 }, upgrade: { min: 1200, max: 4500 }, other: { min: 700, max: 2500 },
  },
  other: {
    power: { min: 700, max: 2200 }, touch: { min: 1200, max: 3800 }, battery: { min: 700, max: 1800 },
    connection: { min: 500, max: 1600 }, other: { min: 700, max: 2500 },
  },
};

export function calculateRepairEstimate(deviceCategory: string, symptomCodes: string[]) {
  const category: DeviceCategory = deviceCategory in referencePartPrices ? deviceCategory as DeviceCategory : "other";
  const uniqueCodes = [...new Set(symptomCodes)];
  const partRanges = uniqueCodes.map(code => referencePartPrices[category][code]).filter((range): range is PriceRange => Boolean(range));
  const partsMin = partRanges.reduce((sum, range) => sum + range.min, 0);
  const partsMax = partRanges.reduce((sum, range) => sum + range.max, 0);
  return {
    partsMin,
    partsMax,
    laborFee: REPAIR_LABOR_FEE,
    totalMin: partsMin + REPAIR_LABOR_FEE,
    totalMax: partsMax + REPAIR_LABOR_FEE,
  };
}
