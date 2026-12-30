import axios from 'axios';
import { reactive } from 'vue';
import { createI18n, type I18nOptions } from 'vue-i18n';
import en from '@/lib/lang/TranslationsEN';
import jp from '@/lib/lang/TranslationsJP';
import cn from '@/lib/lang/TranslationsCN';

export type SupportedLocale = 'ja' | 'en' | 'cn';

const KC3_TRANSLATION_SOURCES: Array<{ locale: 'en' | 'cn'; url: string }> = [
  {
    locale: 'en',
    url: 'https://cdn.jsdelivr.net/gh/KC3Kai/kc3-translations@master/data/en/items.json',
  },
  {
    locale: 'en',
    url: 'https://cdn.jsdelivr.net/gh/KC3Kai/kc3-translations@master/data/en/ships.json',
  },
  {
    locale: 'cn',
    url: 'https://cdn.jsdelivr.net/gh/KC3Kai/kc3-translations@master/data/scn/items.json',
  },
  {
    locale: 'cn',
    url: 'https://cdn.jsdelivr.net/gh/KC3Kai/kc3-translations@master/data/scn/ships.json',
  },
];

const initialMessages = Object.assign({}, en, jp, cn);

export const i18n = createI18n({
  legacy: false,
  locale: 'ja',
  fallbackLocale: 'ja',
  messages: initialMessages as unknown as NonNullable<I18nOptions['messages']>,
});

export const kc3TranslationState = reactive({
  loading: false,
  loaded: false,
  failed: false,
});

export type JsonFetcher = (url: string) => Promise<Record<string, string>>;

const defaultJsonFetcher: JsonFetcher = async (url: string) => {
  const res = await axios.get<Record<string, string>>(url, { timeout: 10000 });
  return res.data;
};

/**
 * Vue I18n および html[lang] を同期する
 */
export function applyAppLocale(locale: SupportedLocale): void {
  i18n.global.locale.value = locale;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale === 'cn' ? 'zh-CN' : locale;
  }
}

/**
 * KC3Kai 翻訳 JSON（英語・簡体字の艦娘名・装備名）を非同期取得して Vue I18n へマージする
 */
export async function loadKc3Translations(fetcher: JsonFetcher = defaultJsonFetcher): Promise<void> {
  if (kc3TranslationState.loading || kc3TranslationState.loaded) {
    return;
  }
  kc3TranslationState.loading = true;
  kc3TranslationState.failed = false;

  const results = await Promise.allSettled(
    KC3_TRANSLATION_SOURCES.map(async (src) => {
      const data = await fetcher(src.url);
      if (data && typeof data === 'object') {
        i18n.global.mergeLocaleMessage(src.locale, data);
      }
    }),
  );

  const succeeded = results.some((r) => r.status === 'fulfilled');
  const failedAny = results.some((r) => r.status === 'rejected');

  kc3TranslationState.loading = false;
  kc3TranslationState.loaded = succeeded;
  kc3TranslationState.failed = failedAny;
}

export default i18n;
