export type VisitorProfileMetadata = {
  country?: string;
  countryCode?: string;
  city?: string;
  region?: string;
  device?: string;
  browser?: string;
  browserVersion?: string;
  os?: string;
  currentPage?: string;
  lastPage?: string;
};

export type HeaderBag = Record<string, string | string[] | undefined>;

function headerValue(headers: HeaderBag, name: string): string {
  const raw = headers[name] ?? headers[name.toLowerCase()];
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === "string" ? value.trim() : "";
}

function safeDecode(value: string): string {
  if (!value || !/%[0-9a-f]{2}/i.test(value)) return value;
  try {
    return decodeURIComponent(value.replace(/\+/g, " "));
  } catch {
    return value;
  }
}

function clean(value: unknown, maxLength = 120): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, maxLength) : "";
}

let regionDisplayNames: Intl.DisplayNames | null | undefined;

export function countryNameForCode(code: string): string {
  const normalized = clean(code, 3).toUpperCase();
  if (!normalized) return "";
  try {
    if (regionDisplayNames === undefined) {
      regionDisplayNames = new Intl.DisplayNames(["en"], { type: "region" });
    }
    const display = regionDisplayNames?.of(normalized);
    return clean(display && display !== normalized ? display : normalized, 80);
  } catch {
    return normalized;
  }
}

export function countryCodeFromHeaders(headers: HeaderBag): string {
  for (const name of ["cf-ipcountry", "x-vercel-ip-country", "x-country-code", "x-geo-country"]) {
    const value = headerValue(headers, name).toUpperCase();
    if (/^[A-Z0-9]{2,3}$/.test(value) && value !== "XX") return value;
  }
  return "SA";
}

export function parseUserAgent(userAgent: string): {
  browser: string;
  browserVersion: string;
  os: string;
  device: string;
} {
  const ua = clean(userAgent, 1024);
  let browser = "Unknown";
  let browserVersion = "";
  const matchVersion = (pattern: RegExp): string => {
    const match = pattern.exec(ua);
    return match?.[1] ? clean(match[1], 24) : "";
  };
  if (!ua) {
    return { browser, browserVersion, os: "Unknown", device: "Desktop" };
  }
  if (/\bEdg\//.test(ua) || /\bEdge\//.test(ua)) {
    browser = "Edge";
    browserVersion = matchVersion(/\b(?:Edg|Edge)\/([\d.]+)/);
  } else if (/\bOPR\//.test(ua) || /\bOpera\b/.test(ua)) {
    browser = "Opera";
    browserVersion = matchVersion(/\b(?:OPR|Opera)\/([\d.]+)/);
  } else if (/\bFirefox\//.test(ua) || /\bFxiOS\//.test(ua)) {
    browser = "Firefox";
    browserVersion = matchVersion(/\b(?:Firefox|FxiOS)\/([\d.]+)/);
  } else if (/\bChrome\//.test(ua) || /\bCriOS\//.test(ua)) {
    browser = "Chrome";
    browserVersion = matchVersion(/\b(?:Chrome|CriOS)\/([\d.]+)/);
  } else if (/\bSafari\//.test(ua)) {
    browser = "Safari";
    browserVersion = matchVersion(/\bVersion\/([\d.]+)/);
  }

  let os = "Unknown";
  if (/\biPad\b|\biPod\b|\biPhone\b/.test(ua)) os = "iOS";
  else if (/\bAndroid\b/.test(ua)) os = "Android";
  else if (/\bWindows\b/.test(ua)) os = "Windows";
  else if (/\bMac OS X\b|\bMacintosh\b/.test(ua)) os = "macOS";
  else if (/\bCrOS\b/.test(ua)) os = "ChromeOS";
  else if (/\bLinux\b/.test(ua)) os = "Linux";

  let device = "Desktop";
  if (/\biPad\b|\bTablet\b/.test(ua)) device = "Tablet";
  else if (/\bMobile\b|\bAndroid\b|\biPhone\b|\biPod\b/.test(ua)) device = "Mobile";

  return { browser, browserVersion, os, device };
}

export function cleanVisitorMetadata(input: Record<string, unknown>): VisitorProfileMetadata {
  const result: VisitorProfileMetadata = {};
  const countryCode = clean(input.countryCode, 3).toUpperCase();
  const country = clean(input.country, 80);
  const city = clean(input.city, 80);
  const region = clean(input.region, 80);
  const device = clean(input.device, 24);
  const browser = clean(input.browser, 32);
  const browserVersion = clean(input.browserVersion, 24);
  const os = clean(input.os, 32);
  const currentPage = clean(input.currentPage, 512);
  const lastPage = clean(input.lastPage, 512);
  if (countryCode && /^[A-Z0-9]{2,3}$/.test(countryCode)) {
    result.countryCode = countryCode;
    result.country = country || countryNameForCode(countryCode);
  } else if (country) {
    result.country = country;
  }
  if (city) result.city = city;
  if (region) result.region = region;
  if (device) result.device = device;
  if (browser) result.browser = browser;
  if (browserVersion) result.browserVersion = browserVersion;
  if (os) result.os = os;
  if (currentPage) result.currentPage = currentPage;
  if (lastPage) result.lastPage = lastPage;
  return result;
}

export function visitorMetadataFromHeaders(headers: HeaderBag): VisitorProfileMetadata {
  const countryCode = countryCodeFromHeaders(headers);
  const city = safeDecode(headerValue(headers, "cf-ipcity") || headerValue(headers, "x-vercel-ip-city"));
  const region = safeDecode(headerValue(headers, "cf-region") || headerValue(headers, "x-vercel-ip-country-region"));
  const parsed = parseUserAgent(headerValue(headers, "user-agent"));
  return cleanVisitorMetadata({
    countryCode,
    country: countryNameForCode(countryCode),
    city,
    region,
    browser: parsed.browser,
    browserVersion: parsed.browserVersion,
    os: parsed.os,
    device: parsed.device
  });
}

export function visitorMetadataFromClientHeaders(headers: HeaderBag): VisitorProfileMetadata {
  const rawCountryCode = safeDecode(headerValue(headers, "x-client-country-code"));
  const rawCountry = safeDecode(headerValue(headers, "x-client-country"));
  const rawCity = safeDecode(headerValue(headers, "x-client-city"));
  const rawRegion = safeDecode(headerValue(headers, "x-client-region"));
  return cleanVisitorMetadata({
    countryCode: rawCountryCode,
    country: rawCountry,
    city: rawCity,
    region: rawRegion
  });
}

export function visitorMetadataFromUserInfo(
  userInfo: Record<string, unknown>,
  payload: Record<string, unknown> = {}
): VisitorProfileMetadata {
  const browserInfo =
    userInfo.browserInfo && typeof userInfo.browserInfo === "object" && !Array.isArray(userInfo.browserInfo)
      ? (userInfo.browserInfo as Record<string, unknown>)
      : {};
  const rawCountryCode = clean(userInfo.countryCode ?? payload.countryCode, 3).toUpperCase();
  const countryCode = /^[A-Z0-9]{2,3}$/.test(rawCountryCode) ? rawCountryCode : "";
  const country = clean(userInfo.country ?? payload.country, 80);
  const city = safeDecode(clean(userInfo.city ?? payload.city, 80));
  const region = safeDecode(clean(userInfo.region ?? payload.region, 80));
  return cleanVisitorMetadata({
    countryCode,
    country: country || (countryCode ? countryNameForCode(countryCode) : ""),
    city,
    region,
    device: browserInfo.device ?? payload.device,
    browser: browserInfo.browser ?? payload.browser,
    browserVersion: browserInfo.browserVersion ?? payload.browserVersion,
    os: browserInfo.os ?? payload.os,
    currentPage: payload.page ?? payload.currentPage ?? userInfo.currentPage,
    lastPage: payload.lastPage ?? userInfo.lastPage ?? payload.page ?? payload.currentPage
  });
}

export function definedMetadata(metadata: VisitorProfileMetadata): VisitorProfileMetadata {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (typeof value === "string" && value.trim()) result[key] = value.trim();
  }
  return result as VisitorProfileMetadata;
}
