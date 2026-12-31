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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function waitForReadyGrecaptcha(onReady: () => void): void {
  let settled = false;
  const finish = () => {
    if (settled) return;
    settled = true;
    onReady();
  };
  const poll = () => {
    if (settled) return;
    if (readGrecaptcha()) {
      finish();
      return;
    }
    const candidate = (window as unknown as { grecaptcha?: Grecaptcha }).grecaptcha;
    if (candidate && typeof candidate.ready === "function") {
      try {
        candidate.ready(() => {
          if (readGrecaptcha()) finish();
          else window.setTimeout(poll, 100);
        });
      } catch {
        window.setTimeout(poll, 100);
      }
      return;
    }
    window.setTimeout(poll, 100);
  };
  poll();
}

/** Reference SC(): injects the Google script and resolves only when usable. */
function loadScript(): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve();
  if (readGrecaptcha()) return Promise.resolve();
  if (scriptLoad) return scriptLoad;
  const existing = Array.from(document.scripts).find((script) =>
    script.src.includes("google.com/recaptcha/api.js"),
  );
  scriptLoad = new Promise<void>((resolve, reject) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    const fail = () => {
      if (settled) return;
      settled = true;
      reject(new Error("recaptcha_load_failed"));
    };
    const attachReady = (script: HTMLScriptElement) => {
      if (script.getAttribute("data-recaptcha-ready") === "1") {
        waitForReadyGrecaptcha(finish);
        return;
      }
      script.addEventListener(
        "load",
        () => {
          script.setAttribute("data-recaptcha-ready", "1");
          waitForReadyGrecaptcha(finish);
        },
        { once: true },
      );
      script.addEventListener("error", fail, { once: true });
    };
    if (existing) {
      attachReady(existing);
      return;
    }
    const script = document.createElement("script");
    script.id = "google-recaptcha-v3";
    script.src = recaptchaScriptUrl();
    script.async = true;
    script.defer = true;
    script.dataset.recaptcha = "true";
    script.onload = () => {
      script.setAttribute("data-recaptcha-ready", "1");
      waitForReadyGrecaptcha(finish);
    };
    script.onerror = fail;
    document.head.appendChild(script);
  }).catch((error) => {
    scriptLoad = null;
    throw error;
  });
  return scriptLoad;
}

async function executeRecaptcha(action: string): Promise<string> {
  const grecaptcha = (window as unknown as { grecaptcha?: Grecaptcha }).grecaptcha;
  if (!grecaptcha || typeof grecaptcha.execute !== "function") return "";
  const execute = grecaptcha.execute.bind(grecaptcha);
  try {
    return await new Promise<string>((resolve) => {
      let settled = false;
      let timeoutId: number | null = null;
      const finish = (token: string) => {
        if (settled) return;
        settled = true;
        if (timeoutId !== null) window.clearTimeout(timeoutId);
        resolve(token);
      };
      const run = () => {
        try {
          Promise.resolve(execute(recaptchaSiteKey(), { action }))
            .then((token) => finish(typeof token === "string" ? token.trim() : ""))
            .catch(() => finish(""));
        } catch {
          finish("");
        }
      };
      if (typeof grecaptcha.ready === "function") {
        try {
          grecaptcha.ready(run);
        } catch {
          run();
        }
      } else {
        run();
      }
      timeoutId = window.setTimeout(() => finish(""), 4000);
    });
  } catch {
    return "";
  }
}

/**
 * Execute Google reCAPTCHA v3 for an audited action (`api_init`, `iam_request`).
 * Mirrors the reference Pv() four-attempt loader: 250ms load retries and
 * 300ms empty-token retries. Returns null when every attempt fails.
 */
export async function getRecaptchaToken(action: string): Promise<string | null> {
  if (typeof window === "undefined") return null;
  const attempts = 4;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      await loadScript();
    } catch {
      if (attempt < attempts - 1) {
        await sleep(250 * (attempt + 1));
        continue;
      }
      return null;
    }
    const grecaptcha = (window as unknown as { grecaptcha?: Grecaptcha }).grecaptcha;
    if (!grecaptcha || typeof grecaptcha.execute !== "function") {
      if (attempt < attempts - 1) {
        await sleep(250 * (attempt + 1));
        continue;
      }
      return null;
    }
    const token = await executeRecaptcha(action);
    if (token) return token;
    if (attempt < attempts - 1) {
      await sleep(300 * (attempt + 1));
    }
  }
  return null;
}
