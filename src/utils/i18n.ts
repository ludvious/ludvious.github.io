export type Locale = "en" | "it";

export const defaultLocale: Locale = "en";

/** Content ids look like "en/oauth" or "it/oauth". */
export function getLocale(id: string): Locale {
	return id.startsWith("it/") ? "it" : "en";
}

export function getSlug(id: string): string {
	return id.replace(/^(en|it)\//, "");
}

export function localePath(locale: Locale, path: string): string {
	return locale === defaultLocale ? path : `/it${path}`;
}

export function alternateLocale(locale: Locale): Locale {
	return locale === "en" ? "it" : "en";
}

export function localeLabel(locale: Locale): string {
	return locale === "en" ? "English" : "Italiano";
}
