import { recaptchaScriptUrl, recaptchaSiteKey } from "./recaptcha-config.ts";

type Grecaptcha = {
  ready?: (callback: () => void) => void;
  execute?: (siteKey: string, options: { action: string }) => Promise<string> | string;
};

function readGrecaptcha(): Grecaptcha | null {
  if (typeof window === "undefined") return null;
  const candidate = (window as unknown as { grecaptcha?: Grecaptcha }).grecaptcha;
  return candidate && typeof candidate.execute === "function" ? candidate : null;
}

let scriptLoad: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve();
  if (readGrecaptcha()) return Promise.resolve();
  if (scriptLoad) return scriptLoad;
  const existing = Array.from(document.scripts).find((script) =>
    script.src.includes("google.com/recaptcha/api.js"),
  );
  scriptLoad = new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    if (existing) {
      existing.addEventListener("load", finish, { once: true });
      existing.addEventListener("error", finish, { once: true });
      window.setTimeout(finish, 1500);
      return;
    }
    const script = document.createElement("script");
    script.src = recaptchaScriptUrl();
    script.async = true;
    script.defer = true;
    script.dataset.recaptcha = "true";
    script.addEventListener("load", finish, { once: true });
    script.addEventListener("error", finish, { once: true });
    document.head.appendChild(script);
    window.setTimeout(finish, 1500);
  });
  return scriptLoad;
}

/**
 * Execute Google reCAPTCHA v3 for an audited action (`api_init`, `iam_request`).
 * Returns null when the script is unavailable so the API client can retry or
 * continue in local sandbox environments without a token.
 */
export async function getRecaptchaToken(action: string): Promise<string | null> {
  if (typeof window === "undefined") return null;
  await loadScript();
  const grecaptcha = readGrecaptcha();
  if (!grecaptcha?.execute) return null;
  try {
    if (typeof grecaptcha.ready === "function") {
      await new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          resolve();
        };
        grecaptcha.ready!(finish);
        window.setTimeout(finish, 1500);
      });
    }
    const token = await grecaptcha.execute(recaptchaSiteKey(), { action });
    return typeof token === "string" && token.trim() ? token.trim() : null;
  } catch {
    return null;
  }
}
