import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";

const SEO_TITLE = "LANTERN 1217 — 나만의 게임을 만들고 플레이하는 플랫폼";
const SEO_DESCRIPTION = "LANTERN 1217은 누구나 3D 게임과 가상 세계를 만들고, 다른 크리에이터의 게임을 플레이하며 친구·그룹과 함께하는 한국어 게임 플랫폼입니다.";
const SITE_URL = "https://lantern-platform.onrender.com";

export default function RootDocument({ children }: PropsWithChildren) {
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: "LANTERN 1217",
        alternateName: ["LANTERN", "랜턴", "Lantern 1217"],
        url: SITE_URL,
        description: SEO_DESCRIPTION
      },
      {
        "@type": "WebSite",
        name: "LANTERN 1217",
        alternateName: ["LANTERN", "Lantern 1217"],
        url: SITE_URL,
        inLanguage: "ko-KR",
        description: SEO_DESCRIPTION,
        publisher: { "@type": "Organization", name: "LANTERN 1217", url: SITE_URL }
      }
    ]
  };

  return (
    <html lang="ko">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <meta name="theme-color" content="#0D0B12" />
        <meta name="color-scheme" content="dark" />
        <meta name="description" content={SEO_DESCRIPTION} />
        <meta name="application-name" content="LANTERN 1217" />
        <meta name="author" content="LANTERN" />
        <meta name="robots" content="index,follow,max-image-preview:large" />
        <meta name="googlebot" content="index,follow,max-image-preview:large" />
        <link rel="canonical" href={SITE_URL + "/"} />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="LANTERN 1217" />
        <meta property="og:title" content={SEO_TITLE} />
        <meta property="og:description" content={SEO_DESCRIPTION} />
        <meta property="og:url" content={SITE_URL + "/"} />
        <meta property="og:locale" content="ko_KR" />
        <meta name="twitter:card" content="summary" />
        <meta name="twitter:title" content={SEO_TITLE} />
        <meta name="twitter:description" content={SEO_DESCRIPTION} />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="LANTERN 1217" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="icon" href="/lantern-icon.svg" type="image/svg+xml" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
        <script src="https://js.tosspayments.com/v2/standard" async />
        <title>{SEO_TITLE}</title>
        <ScrollViewStyleReset />
        <style>{`
          html, body {
            width: 100%;
            min-height: 100%;
            margin: 0;
            padding: 0;
            background: #0D0B12 !important;
            color: #F4EFF9;
          }
          body {
            min-height: 100vh;
            overflow-x: hidden;
          }
          #root {
            display: flex;
            width: 100%;
            min-height: 100vh;
            flex: 1;
            background: #0D0B12 !important;
          }
          * { box-sizing: border-box; }
          ::selection { background: #765798; color: #fff; }
        `}</style>
      </head>
      <body>{children}</body>
    </html>
  );
}
