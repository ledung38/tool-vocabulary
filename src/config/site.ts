import { env } from "@/config/env";
import { Routes } from "@/lib/enum/routes";

export interface NavItem {
  key: string;
  label: string;
  children?: {
    key: string;
    label: string;
  }[];
}

export const siteConfig = {
  name: "VocabFlow",
  shortName: "VocabFlow",
  titleTemplate: "%s | VocabFlow",
  description:
    "Ứng dụng web học từ vựng tiếng Anh tương tác với Excel/CSV/Google Sheets, chế độ gõ từng ký tự Hangman và phát âm US.",
  url: env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, ""),
  locale: "vi_VN",
  lang: "vi",
  ogImage: "/og-image.png",
  keywords: [] as string[],
  creator: "",
  contact: {
    email: "contact@example.com",
    phone: "+84 000 000 000",
    address: "Ho Chi Minh City, Vietnam",
  },
  socials: {
    facebook: "",
    instagram: "",
    linkedin: "",
  },
  navItems: [
    {
      key: Routes.HOME,
      label: "Home",
    },
  ] as NavItem[],
} as const;

export type SiteConfig = typeof siteConfig;
