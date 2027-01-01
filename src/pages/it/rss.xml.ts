import rss from "@astrojs/rss";
import { getPostsByLocale } from "@/data/post";
import { siteConfig } from "@/site.config";
import { getSlug } from "@/utils/i18n";

export const GET = async () => {
	const posts = await getPostsByLocale("it");

	return rss({
		title: siteConfig.title,
		description: siteConfig.description,
		site: import.meta.env.SITE,
		items: posts.map((post) => ({
			title: post.data.title,
			description: post.data.description,
			pubDate: post.data.publishDate,
			link: `it/posts/${getSlug(post.id)}/`,
		})),
	});
};
