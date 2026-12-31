import type { Metadata } from "next";

export const siteUrl = "https://uncert.vercel.app";
const image = {
  url: siteUrl + "/uncertainty.png",
  width: 1200,
  height: 630,
  alt: "Uncertainty — Pure luck. A free hourly draw.",
};

export function pageMetadata(path: string, title: string, description: string): Metadata {
  const url = new URL(path, siteUrl).href;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      siteName: "Uncertainty",
      url, title, description,
      images: [image],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
