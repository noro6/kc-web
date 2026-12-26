import { createI18n, type I18nOptions } from 'vue-i18n';
import Lang from '@/lib/lang';

export type SupportedLocale = 'ja' | 'en' | 'cn';

export const i18n = createI18n({
  legacy: false,
  locale: 'ja',
  fallbackLocale: 'ja',
  messages: Lang as unknown as NonNullable<I18nOptions['messages']>,
});

export default i18n;
