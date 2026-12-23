import { siteConfig } from "@/config/site";
import { buildMetadata } from "@/lib/seo/metadata";
import VocabularyApp from "@/modules/vocabulary";

export const metadata = buildMetadata({
  description: siteConfig.description,
  path: "/",
});

export default function HomePage() {
  return <VocabularyApp />;
}
