# Aparecium

[![Chrome Web Store](https://img.shields.io/chrome-web-store/v/pfpkinglncdgldmjnealacfoammkhhak?label=Chrome%20Web%20Store)](https://chromewebstore.google.com/detail/pfpkinglncdgldmjnealacfoammkhhak) [![Users](https://img.shields.io/chrome-web-store/users/pfpkinglncdgldmjnealacfoammkhhak)](https://chromewebstore.google.com/detail/pfpkinglncdgldmjnealacfoammkhhak)

A Chrome extension that renders **Markdown**, **PlantUML**, **OpenAPI**, and **GraphQL schema** files directly in the browser when viewing them in Azure DevOps (dev.azure.com) or GitHub (github.com) — and, for GraphQL schemas, also on raw files served by any site.

On open Pull Requests you can also add, read, reply to and resolve review comments right from the rendered Markdown.

## Features

- 📄 Renders `.md` files with GitHub-style formatting
- 📊 Renders `.puml` / `.plantuml` diagrams via [plantuml.com](https://plantuml.com)
- 🧜 Renders `.mmd` / `.mermaid` files and ` ```mermaid ` code blocks in Markdown with [Mermaid](https://mermaid.js.org/) (locally, no external server)
- 📑 Renders `.yaml` / `.yml` / `.json` OpenAPI (Swagger) specs with [Swagger UI](https://swagger.io/tools/swagger-ui/), re-skinned (light/dark) with a page outline, spec summary and source view
- 🕸️ Renders `.graphql` / `.gql` GraphQL SDL schema files with [GraphQL Voyager](https://github.com/APIs-guru/graphql-voyager) — an interactive, explorable graph of types and their relationships. Works both in Azure DevOps and on raw schema files served directly by any site (e.g. `https://api.example.com/graphql/schema.graphql`)
- 🔗 Relative links in Markdown work and the back button navigates history
- 🔍 Zoom in/out on diagrams (buttons or `Ctrl/Cmd + scroll`)
- 💬 **Manage comments on open Pull Requests** directly from the rendered view: hover a block of rendered Markdown and click **+** to comment on the matching source lines, and see existing PR threads inline with reply and resolve/reopen (block-level anchoring; needs a PAT with Code read & write)
- 🔀 Works on regular file views **and** Pull Request file views
- 🐙 Also works on GitHub: file pages (`/blob/…`) and the *Files changed* tab of pull requests
- 🗂️ Markdown viewer shows a table of contents with a collapsible, filterable tree of the repo's renderable files underneath
- 🔒 Supports private repositories via a Personal Access Token (PAT)
- 🔵 Shows a small floating icon over recognized documents — click it to open the rendered view in a new tab (nothing opens automatically)
- 🎨 The icon is a gradient chip (with the Aparecium badge in its corner) whose color/glyph reflects the doc type (Markdown, PlantUML, Mermaid, OpenAPI, GraphQL), and for diagrams it shows the detected kind (Sequence, Class, Component, State, ...) in the tooltip when it can be determined from the file content

## Installation

Install **[Aparecium from the Chrome Web Store](https://chromewebstore.google.com/detail/pfpkinglncdgldmjnealacfoammkhhak)**. Updates are installed automatically.

Want to run it from source instead? See [Development](#development).

### Configure your token (for private repositories)

1. Click the extension icon in the toolbar
2. Paste your Azure DevOps **Personal Access Token** (and/or a GitHub token, see [Usage](#usage))
3. Click **Save**

To create a PAT in Azure DevOps:
- Go to `dev.azure.com` → User Settings → Personal access tokens
- Create a token with **Code (read)** scope (use **Code (read & write)** to post PR comments)

### (Optional) Restrict which domains can trigger raw GraphQL detection

Since raw `.graphql`/`.gql` file detection works on **any** site (not just
Azure DevOps), you can restrict it to specific domains via the extension
popup: enter one hostname per line under **Allowed domains for raw GraphQL
schema files** (e.g. `api-ppe.wag-test.local`). Subdomains of an allowed
domain are matched automatically. Leave the list empty to allow detection on
any site (the default). Azure DevOps is always allowed regardless of this
list.

## Usage

1. Browse to any `.md`, `.puml`, `.yaml`/`.yml`, `.json`, `.mmd`/`.mermaid`, or `.graphql`/`.gql` file in Azure DevOps — or a raw `.graphql`/`.gql` schema file served by any site
2. A small floating icon appears in the bottom-right corner of the page, colored/shaped according to the doc type, indicating the file was recognized
3. Click the icon to open the rendered content in a new tab

**GitHub:** on a file page (`/blob/…`) you get the floating icon plus an *Aparecium* button next to Raw/Copy/Blame. On a pull request's *Files changed* tab each renderable file header gets an *Aparecium* button that renders the PR head version. Public repos work out of the box; for private repos (and to avoid API rate limits on PRs) add a GitHub token in the extension popup (classic `repo` scope, or fine-grained *Contents: Read* + *Pull requests: Read*). PR commenting is Azure DevOps only.

For Mermaid and PlantUML files, the extension briefly inspects the file content to detect the specific diagram kind (e.g. Sequence, Class, Component, State) and shows it in the icon's tooltip.

OpenAPI files (`.yaml`, `.yml`, `.json`) are rendered with Swagger UI. If a file cannot be recognised as a valid OpenAPI/Swagger spec a warning is shown but rendering is still attempted.

Mermaid diagrams in `.mmd`/`.mermaid` files are rendered with zoom controls. Mermaid ` ```mermaid ` fenced code blocks inside `.md` files are also rendered inline.

GraphQL schema files (`.graphql`/`.gql`) are rendered with [GraphQL Voyager](https://github.com/APIs-guru/graphql-voyager), showing an interactive, explorable diagram of all types and how they relate to each other. On non-Azure-DevOps sites, the extension only shows the icon after sniffing the page content for actual SDL keywords (`type`, `schema`, `interface`, `enum`, ...) — a URL merely containing "graphql" is not enough to trigger it.

### Managing PR comments

On an **open** Pull Request file view, the rendered Markdown tab doubles as a review surface:

- **Add a comment** — hover a block (paragraph, list item, heading, code block, ...) and click **+** to start a thread anchored to the matching source lines.
- **Read threads** — existing PR threads on the file appear as an overlay next to the content they refer to; resolved threads are collapsed by default.
- **Reply and resolve** — reply to a thread, or mark it resolved / reopen it, without leaving the rendered view.

Comments are posted to Azure DevOps as you (via your PAT), so the token must have the **Code (read & write)** scope.

### How GraphQL rendering works under the hood

GraphQL Voyager needs to spin up a Web Worker (for its graph-layout engine) using a `blob:` URL, which Chrome's regular extension-page CSP forbids outright. To work around this, the Voyager UI is rendered inside a Chrome **sandboxed page** (`voyager-sandbox.html`), which is allowed a more permissive CSP for exactly this use case. The outer render tab (`render-graphql.html`) fetches the raw schema text, converts it to introspection JSON using a vendored copy of `graphql-js`, and hands it off to the sandboxed iframe via `postMessage`. Everything — Voyager's UI bundle and the GraphQL parser — is vendored locally in `lib/`; no schema content or introspection data is sent to any external server.

## Development

To work on the extension, load it as an unpacked extension:

1. Clone the repo: `git clone https://github.com/lukasblaho/aparecium.git`
2. Open `chrome://extensions` and enable **Developer mode** (top-right toggle)
3. Click **Load unpacked** and select the `aparecium` folder (the one containing `manifest.json`)

If you also have the Web Store version installed, disable it while developing so the two don't both act on the same pages.

After you change the code, click the **refresh icon** on the extension card and reload the page you're testing on.

### Releasing

1. Bump `version` in `manifest.json` and update `CHANGELOG.md`, then commit
2. Run `scripts/release.sh` (or `scripts/release.sh --tag` to also create and push a `v<version>` tag). This builds `dist/aparecium-<version>.zip`
3. Upload the zip in the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole)

## Privacy note

PlantUML diagram source is sent to the public [plantuml.com](https://plantuml.com) server for rendering. If your diagrams contain sensitive information, consider running a [local PlantUML server](https://plantuml.com/starting) instead.

OpenAPI specs are rendered entirely **locally** using the bundled Swagger UI library — no data is sent to any external server.

Mermaid diagrams are also rendered entirely **locally** using the bundled Mermaid library.

GraphQL schema diagrams are also rendered entirely **locally** using the bundled GraphQL Voyager and `graphql-js` libraries — no schema content leaves your browser. Note that the extension requests broad host permissions (`<all_urls>`) so it can detect and fetch raw `.graphql`/`.gql` files served on any site; it only activates its icon after positively sniffing GraphQL SDL content.
