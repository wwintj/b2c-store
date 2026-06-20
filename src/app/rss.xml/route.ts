import { createBlogFeedResponse } from "@/lib/blog-feed";

export const dynamic = "force-dynamic";

export async function GET() {
  return createBlogFeedResponse("zh", "rss.xml");
}
