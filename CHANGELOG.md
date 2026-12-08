# Changelog

All notable changes to Aparecium, newest first. Add each change under **Unreleased**; when a version is released, rename that section to the version and date.

## 1.2.1 - 2026-12-08

### Fixed
- Files opened from an Azure DevOps commit page (e.g. from a PR's Commits tab) returned 404 because the branch was ignored; the viewer now loads the file at that commit.
- Markdown viewer shows Diff and Changes for a single commit, compared against its parent.

## 1.2.0 - 2026-12-04

### Added
- Download menu in the Markdown viewer: save the rendered file as Markdown, PDF (via the browser's print dialog, with a print stylesheet) or PNG.
- Expand button on Mermaid and PlantUML diagrams in Markdown: full-screen viewer with zoom and pan.

## 1.1.0 - 2026-12-02

### Added
- Copy button on code blocks in the Markdown viewer (appears on hover, shows a check after copying).
- Diff tab in the Markdown viewer for PR files (Azure DevOps and GitHub): line diff against the PR's base commit, with collapsed unchanged lines and added/removed counts.
- Changes toggle in the rendered Markdown view for PR files: highlights changed blocks and shows removed text inline. It's on by default and the choice is remembered.

### Changed
- Wider content column in the Markdown viewer.

## 1.0.1 - 2026-11-18

### Changed
- Removed the unused `tabs` permission.

## 1.0.0

### Added
- GitHub support: blob pages and PR file views.
- Repo file tree under the table of contents in the Markdown viewer.
- Renamed the extension to Aparecium; new icon and gradient floating-icon chips.
- Azure DevOps PR comments shown and postable on rendered Markdown, as an overlay layer.
- Dark theme with light/dark switcher, and a source line numbers toggle.
- Redesigned PlantUML and OpenAPI viewers; shared light/dark theme for PlantUML, OpenAPI and GraphQL.
- GraphQL schema visualization (GraphQL Voyager) with a domain allowlist.
- Mermaid rendering for `.mmd`/`.mermaid` files and inline Markdown blocks.
