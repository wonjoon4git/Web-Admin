import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="ko" style={{ backgroundColor: "#000", height: "100%" }}>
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
              html { background-color: #000 !important; height: 100%; }
              body {
                background-color: #000 !important;
                margin: 0;
                padding: 0;
                height: 100%;
                display: flex;
                align-items: center;
                justify-content: center;
              }
              #root {
                width: 393px !important;
                max-width: 393px !important;
                height: 852px !important;
                flex-shrink: 0;
                background-color: #fff;
                position: relative;
                overflow: hidden;
              }
            `,
          }}
        />
      </head>
      <body style={{ backgroundColor: "#000" }}>{children}</body>
    </html>
  );
}
