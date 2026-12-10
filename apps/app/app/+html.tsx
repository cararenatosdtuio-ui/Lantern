import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";

export default function RootDocument({ children }: PropsWithChildren) {
  return (
    <html lang="ko">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <meta name="theme-color" content="#0D0B12" />
        <meta name="color-scheme" content="dark" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="LANTERN" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="icon" href="/lantern-icon.svg" type="image/svg+xml" />
        <script src="https://js.tosspayments.com/v2/standard" async />
        <title>LANTERN — 너의 세계를 시작해</title>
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
