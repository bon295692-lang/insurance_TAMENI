import type { PlateInfo, VehicleInfo } from "./types";

type UnknownRecord = Record<string, unknown>;

const ARABIC_INDIC_DIGITS: Record<string, string> = {
  "٠": "0",
  "١": "1",
  "٢": "2",
  "٣": "3",
  "٤": "4",
  "٥": "5",
  "٦": "6",
  "٧": "7",
  "٨": "8",
  "٩": "9",
  "۰": "0",
  "۱": "1",
  "۲": "2",
  "۳": "3",
  "۴": "4",
  "۵": "5",
  "۶": "6",
  "۷": "7",
  "۸": "8",
  "۹": "9",
};

/** Reference plate-letter transliteration (runtime module 716). */
const ARABIC_PLATE_LETTERS: Record<string, string> = {
  "ا": "A",
  "أ": "A",
  "آ": "A",
  "ب": "B",
  "ج": "J",
  "ح": "J",
  "د": "D",
  "ر": "R",
  "س": "S",
  "ص": "X",
  "ط": "T",
  "ع": "E",
  "ق": "G",
  "ك": "K",
  "ل": "L",
  "م": "Z",
  "ن": "N",
  "ه": "H",
  "و": "U",
  "ى": "V",
  "ي": "V",
};

function isRecord(value: unknown): value is UnknownRecord {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function asRecord(value: unknown): UnknownRecord | null {
  return isRecord(value) ? value : null;
}

function text(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function firstText(record: UnknownRecord | null, keys: readonly string[]): string {
  if (!record) return "";
  for (const key of keys) {
    const value = text(record[key]);
    if (value) return value;
  }
  return "";
}

function mapArabicDigits(value: string): string {
  return value.replace(/[٠-٩۰-۹]/g, (char) => ARABIC_INDIC_DIGITS[char] ?? char);
}

function mapArabicPlateLetters(value: string): string {
  return value.replace(/[اأآبحدسرصط ع ق ك ل م ن هـوىي]/g, (char) => {
    if (char === " ") return char;
    return ARABIC_PLATE_LETTERS[char] ?? char;
  });
}

function stringifyPart(value: unknown): string {
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === "string" || typeof item === "number") return String(item);
        if (isRecord(item)) {
          return firstText(item, ["letter", "char", "value", "text", "number", "digit", "plate"]);
        }
        return "";
      })
      .join("");
  }
  if (isRecord(value)) {
    return firstText(value, ["letter", "char", "value", "text", "number", "digit", "plate"]);
  }
  return text(value);
}

/** Normalizes a plate string for display: ASCII digits, Latin plate letters, one space. */
export function normalizePlateNumber(value: unknown): string {
  let out = mapArabicDigits(stringifyPart(value))
    .replace(/[\u0640\u064B-\u0652]/g, "")
    .replace(/[إأآ]/g, "ا");
  out = out.replace(/[^\x00-\x7F]/g, (char) => ARABIC_PLATE_LETTERS[char] ?? char);
  out = out.replace(/[-_/\\|,]+/g, " ").replace(/\s+/g, " ").trim();
  if (!out) return "";
  out = mapArabicPlateLetters(out).toUpperCase();
  const letters = out.replace(/[^A-Z]/g, "");
  const digits = out.replace(/[^0-9]/g, "");
  if (letters && digits) return `${letters} ${digits}`;
  return out;
}

export interface PlateDisplayParts {
  plate: string;
  letters: string;
  digits: string;
}

export function plateDisplayParts(plate: unknown): PlateDisplayParts {
  const normalized = normalizePlateNumber(plate);
  return {
    plate: normalized,
    letters: normalized.replace(/[^A-Z]/g, ""),
    digits: normalized.replace(/[^0-9]/g, ""),
  };
}

function extractPlateInfo(plateInfo: unknown, fallbackRecord?: UnknownRecord | null): PlateInfo | null {
  if (typeof plateInfo === "string") {
    const plateNumber = normalizePlateNumber(plateInfo);
    if (!plateNumber) return null;
    const parts = plateDisplayParts(plateNumber);
    return { plateNumber, plateLetters: parts.letters, plateDigits: parts.digits };
  }
  const info = asRecord(plateInfo);
  const referenceCombined = info
    ? (() => {
        const full = firstText(info, ["fullPlateAr", "plateDesc", "fullPlateEn"]);
        if (full) return full;
        const plateText = [info.plateText1, info.plateText2, info.plateText3]
          .map((part) => text(part))
          .filter(Boolean)
          .join(" ");
        if (!plateText) return "";
        const numberPart = firstText(info, ["plateNumber", "plateNo", "plate"]);
        return [plateText, numberPart].filter(Boolean).join(" ");
      })()
    : "";
  const direct = referenceCombined || firstText(info, [
    "plateNumber",
    "plateNo",
    "plate",
    "plateValue",
    "plateDisplay",
    "plateCode",
    "number",
    "value",
  ]) || firstText(fallbackRecord ?? null, [
    "plateNumber",
    "plateNo",
    "plate",
    "plateValue",
    "plateDisplay",
    "fullPlateAr",
    "plateDesc",
    "fullPlateEn",
  ]);

  const lettersRaw = info
    ? firstText(info, [
        "plateLetters",
        "plateLetter",
        "letters",
        "letter",
        "lettersPart",
        "letterPart",
        "plateChars",
        "chars",
        "plateCharacters",
        "plateArabicLetters",
      ]) || stringifyPart(info["plateLetters"]) || stringifyPart(info["letters"]) || stringifyPart(info["plateChars"])
    : "";
  const digitsRaw = info
    ? firstText(info, [
        "plateDigits",
        "plateDigit",
        "digits",
        "digit",
        "plateNumbers",
        "plateNumberPart",
        "numberPart",
        "digitsPart",
        "digitPart",
        "numbers",
      ]) || stringifyPart(info["plateDigits"]) || stringifyPart(info["digits"]) || stringifyPart(info["plateNumbers"])
    : "";
  const fallbackLetters = firstText(fallbackRecord ?? null, [
    "plateLetters",
    "plateLetter",
    "letters",
    "plateChars",
  ]);
  const fallbackDigits = firstText(fallbackRecord ?? null, [
    "plateDigits",
    "digits",
    "plateNumbers",
    "plateNumberPart",
  ]);
  const letters = normalizePlateNumber(lettersRaw || fallbackLetters).replace(/[^A-Z]/g, "");
  const digitsPart = mapArabicDigits(digitsRaw || fallbackDigits).replace(/[^0-9]/g, "");

  let plateNumber = normalizePlateNumber(direct);
  if (!plateNumber && (letters || digitsPart)) {
    plateNumber = normalizePlateNumber(`${letters} ${digitsPart}`);
  }
  if (!plateNumber) return null;
  const parts = plateDisplayParts(plateNumber);
  return {
    ...(info ?? {}),
    plateNumber,
    plateLetters: letters || parts.letters,
    plateDigits: digitsPart || parts.digits,
  };
}

function extractMakerLogo(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (isRecord(value)) {
    for (const key of ["url", "src", "path", "image", "logo", "logoUrl", "value"]) {
      const found = extractMakerLogo(value[key]);
      if (found) return found;
    }
  }
  return "";
}

function numberOrString(value: unknown): number | string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const out = mapArabicDigits(text(value));
  return out || undefined;
}

function normalizeVehicleRecord(record: UnknownRecord | null): VehicleInfo | null {
  if (!record) return null;
  const nested = asRecord(record.vehicle);
  const request = asRecord(record.request);
  const vehicle = asRecord(record.vehicle) ?? record;
  const info = request ?? (nested ? asRecord(nested.request) : null) ?? vehicle;
  const merged: UnknownRecord = { ...vehicle, ...(info ?? {}) };

  const make =
    firstText(vehicle, ["make", "vehicleMaker", "maker", "carMake", "manufacturer"]) ||
    firstText(info, ["make", "vehicleMaker", "maker", "carMake", "manufacturer"]) ||
    firstText(merged, ["make", "vehicleMaker", "maker", "carMake", "manufacturer"]);
  const model =
    firstText(vehicle, ["model", "vehicleModel", "carModel"]) ||
    firstText(info, ["model", "vehicleModel", "carModel"]) ||
    firstText(merged, ["model", "vehicleModel", "carModel"]);
  const year =
    numberOrString(vehicle.year ?? vehicle.modelYear) ??
    numberOrString(info?.year ?? info?.modelYear) ??
    numberOrString(merged.year ?? merged.modelYear);
  const vin = firstText(merged, ["vin", "chassisNumber", "chassis", "serialNumber"]);
  const customId = firstText(merged, ["customId", "customID", "id", "vehicleId"]);
  const plateInfo = extractPlateInfo(
    info?.plateInfo ?? vehicle.plateInfo ?? merged.plateInfo,
    merged,
  );
  const plateNumber =
    plateInfo?.plateNumber ||
    normalizePlateNumber(merged.plateNumber ?? vehicle.plateNumber ?? info?.plateNumber);

  const result: VehicleInfo = {
    ...(vehicle as VehicleInfo),
    ...(make ? { make, vehicleMaker: make } : {}),
    ...(model ? { model, vehicleModel: model } : {}),
    ...(year !== undefined ? { year, modelYear: year } : {}),
    ...(vin ? { vin } : {}),
    ...(customId ? { customId } : {}),
    ...(plateInfo ? { plateInfo } : {}),
    ...(plateNumber ? { plateNumber } : {}),
  };
  const logo = extractMakerLogo(info?.makerLogo ?? vehicle.makerLogo ?? merged.makerLogo);
  if (logo) result.makerLogo = logo;

  const hasMeaningful = Boolean(
    result.make ||
      result.model ||
      result.vin ||
      result.plateNumber ||
      result.year !== undefined ||
      result.color ||
      result.ownerName ||
      result.registrationStatus ||
      result.insuranceStatus,
  );
  return hasMeaningful ? result : null;
}

/**
 * Normalizes a /api/vicinfomain/createRequest response (or a stored inquiry /
 * vehicle object) into the VehicleInfo shown on the details step.
 *
 * The live reference can return either `{ request: { vehicleMaker, plateInfo } }`
 * or a sandbox compatibility `{ vehicle: { make, plateNumber } }` object; both
 * are accepted, including array envelopes (first item wins).
 */
export function vehicleFromInquiry(raw: unknown): VehicleInfo | null {
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const found = vehicleFromInquiry(item);
      if (found) return found;
    }
    return null;
  }
  const record = asRecord(raw);
  if (!record) return null;
  if (isRecord(record.vehicle) || isRecord(record.request) || isRecord(record.result)) {
    const resultRecord = isRecord(record.result) ? record.result : record;
    const fromResult = normalizeVehicleRecord(resultRecord);
    if (fromResult) return fromResult;
  }
  return normalizeVehicleRecord(record);
}
