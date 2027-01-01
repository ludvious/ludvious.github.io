import { type CollectionEntry, getCollection } from "astro:content";
import { getLocale, type Locale } from "@/utils/i18n";

/** filter out draft posts based on the environment */
export async function getAllPosts(): Promise<CollectionEntry<"post">[]> {
	return await getCollection("post", ({ data }) => {
		return import.meta.env.PROD ? !data.draft : true;
	});
}

export async function getPostsByLocale(locale: Locale): Promise<CollectionEntry<"post">[]> {
	const posts = await getAllPosts();
	return posts.filter((post) => getLocale(post.id) === locale);
}

/** groups posts by year, using the year as the key */
export function groupPostsByYear(posts: CollectionEntry<"post">[]) {
	return Object.groupBy(posts, (post) => post.data.publishDate.getFullYear().toString());
}
