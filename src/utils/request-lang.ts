import { Request } from 'express';

/** Languages the API ships translations for. */
export const SUPPORTED_LANGS = ['en', 'vi'] as const;
export const DEFAULT_LANG = 'en';

/**
 * Resolve the request language from the `Accept-Language` header.
 *
 * Guards run before nestjs-i18n's language interceptor, so `I18nContext` is not
 * yet populated there. Guards use this helper to translate in the right language
 * by reading the header directly (first tag, base subtag), defaulting to English.
 */
export function resolveRequestLang(request: Request): string {
  const header = request.headers['accept-language'];
  if (!header) {
    return DEFAULT_LANG;
  }
  const first = header.split(',')[0]?.trim().split(';')[0]?.trim() ?? '';
  const base = first.split('-')[0].toLowerCase();
  return (SUPPORTED_LANGS as readonly string[]).includes(base) ? base : DEFAULT_LANG;
}
