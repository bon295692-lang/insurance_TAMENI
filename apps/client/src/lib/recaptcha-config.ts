/**
 * Public Google reCAPTCHA site key. This key is intentionally shipped to the
 * browser; secrets must only live in server-side environment variables.
 */
export const DEFAULT_RECAPTCHA_SITE_KEY = "6LeqTFUuAAAAADzhRqSpdEi_umGtPP8XQyZxM3qo";

export function recaptchaSiteKey(): string {
  return (process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || DEFAULT_RECAPTCHA_SITE_KEY).trim();
}

export function recaptchaScriptUrl(siteKey: string = recaptchaSiteKey()): string {
  return `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(siteKey)}`;
}
