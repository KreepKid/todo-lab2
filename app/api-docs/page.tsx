export const metadata = { title: "API Docs — TaskFlow" };

export default function ApiDocsPage() {
  return (
    <html lang="en">
      <head>
        <title>TaskFlow API Docs</title>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link
          rel="stylesheet"
          href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css"
        />
        <style>{`
          body { margin: 0; background: #0a0a0a; }
          .swagger-ui .topbar { display: none; }
          .swagger-ui { color: #f9fafb; }
          .swagger-ui .info .title { color: #3b82f6; }
          .swagger-ui section.models { display: none; }
        `}</style>
      </head>
      <body>
        <div id="swagger-ui" />
        <script
          src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"
          /* Next.js won't server-render this — it runs in the browser */
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.onload = function () {
                SwaggerUIBundle({
                  url: "/api/openapi",
                  dom_id: "#swagger-ui",
                  presets: [SwaggerUIBundle.presets.apis, SwaggerUIBundle.SwaggerUIStandalonePreset],
                  layout: "BaseLayout",
                  tryItOutEnabled: true,
                  requestInterceptor: (req) => { req.headers["Content-Type"] = "application/json"; return req; }
                });
              };
            `,
          }}
        />
      </body>
    </html>
  );
}
