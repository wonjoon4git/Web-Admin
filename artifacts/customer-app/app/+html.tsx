import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="ko">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no"
        />
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              html, body {
                margin: 0;
                padding: 0;
                background-color: #000;
                height: 100%;
              }
              #root {
                max-width: 393px;
                margin: 0 auto;
                background-color: #fff;
                min-height: 100%;
                position: relative;
              }
            `,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
