// Quattordici versioni della pagina: sei lingue e otto parlate d'Italia. I testi stanno in src/i18n.
import en from '../i18n/en.json';
import it from '../i18n/it.json';
import es from '../i18n/es.json';
import zh from '../i18n/zh.json';
import hi from '../i18n/hi.json';
import ar from '../i18n/ar.json';
import scn from '../i18n/scn.json';
import pugliese from '../i18n/pugliese.json';
import trentino from '../i18n/trentino.json';
import toscano from '../i18n/toscano.json';
import veneto from '../i18n/veneto.json';
import sardo from '../i18n/sardo.json';
import romano from '../i18n/romano.json';
import napoletano from '../i18n/napoletano.json';

export type Copy = typeof en;
export const copy = { en, zh, hi, es, ar, it, romano, napoletano, scn, pugliese, trentino, toscano, veneto, sardo } satisfies Record<string, Copy>;
export type Code = keyof typeof copy;

interface Language { name: string; tag: string; short: string; slug: string; rtl?: boolean; dialect?: boolean }
export const languages: Record<Code, Language> = {
  en: { name: 'English', tag: 'en', short: 'EN', slug: '' },
  zh: { name: '中文', tag: 'zh-Hans', short: '中', slug: 'zh' },
  hi: { name: 'हिन्दी', tag: 'hi', short: 'हि', slug: 'hi' },
  es: { name: 'Español', tag: 'es', short: 'ES', slug: 'es' },
  ar: { name: 'العربية', tag: 'ar', short: 'ع', slug: 'ar', rtl: true },
  it: { name: 'Italiano', tag: 'it', short: 'IT', slug: 'it' },
  romano: { name: 'Romano', tag: 'it-x-romano', short: 'ROM', slug: 'romano', dialect: true },
  napoletano: { name: 'Napulitano', tag: 'nap', short: 'NAP', slug: 'napoletano', dialect: true },
  scn: { name: 'Sicilianu', tag: 'scn', short: 'SIC', slug: 'siciliano', dialect: true },
  pugliese: { name: 'Pugliese', tag: 'it-x-pugliese', short: 'PUG', slug: 'pugliese', dialect: true },
  trentino: { name: 'Trentin', tag: 'it-x-trentino', short: 'TRE', slug: 'trentino', dialect: true },
  toscano: { name: 'Toscano', tag: 'it-x-toscano', short: 'TOS', slug: 'toscano', dialect: true },
  veneto: { name: 'Vèneto', tag: 'vec', short: 'VEN', slug: 'veneto', dialect: true },
  sardo: { name: 'Sardu', tag: 'sc', short: 'SAR', slug: 'sardo', dialect: true },
};

/** Le date dei dialetti seguono l'italiano; in arabo restano le cifre occidentali. */
export const dateTag = (code: Code) => (languages[code].dialect ? 'it' : code === 'ar' ? 'ar-u-nu-latn' : languages[code].tag);
/** Il giorno per esteso, con l'iniziale maiuscola: «Mercoledì 23 dicembre». */
export function dayName(day: string, code: Code) {
  const name = new Intl.DateTimeFormat(dateTag(code), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(day));
  return name.charAt(0).toUpperCase() + name.slice(1);
}
export const path = (code: Code) => `/${languages[code].slug && `${languages[code].slug}/`}`;
/** Per le pagine che esistono in ogni lingua: l'inglese sta alla radice. */
export const everyLanguage = (Object.keys(languages) as Code[]).map((code) => ({ code, lang: languages[code].slug || undefined }));
