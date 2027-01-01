import { type CollectionEntry, getCollection } from "astro:content";
import { getLocale, type Locale } from "@/utils/i18n";

export async function getProjectsByLocale(locale: Locale): Promise<CollectionEntry<"project">[]> {
	const projects = await getCollection("project");
	return projects.filter((project) => getLocale(project.id) === locale);
}
