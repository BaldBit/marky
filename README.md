# HTMLtoMD Editor Documentation

## Overview

HTMLtoMD is a wiki that runs entirely in the browser. Pages are organised in spaces, written in Markdown, and can be made from existing HTML. There is no server: everything is stored in the browser's IndexedDB and is never uploaded. It is built with React, TypeScript, and Vite.

Because the pages are only in your browser, clearing the site's data deletes them. Download a backup regularly, from **Settings and backup**.

## Features

- **Spaces and pages**: Pages can be nested. **Add a page inside** in a page's menu makes a nested page. Drag pages in the sidebar (on a phone, hold a page until it lifts), or use **Move…** in the menu, which can also move them to another space. Every page has its own address.
- **Editing**: Edit formatted text, or press **Edit as Markdown**, which is in the page's menu on a phone. To see what changed, open **History** in the page's menu.
- **Insert menu**: Type `/` at the start of a line or after a space to add a heading, list, table, image, note, diagram or template. Keep typing to narrow it down.
- **Colored notes**: Info, tip, warning and danger boxes. Press Enter on an empty last line to leave one, or Backspace at its start to turn it back into text. In Markdown they are quotes that start with `[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]` or `[!CAUTION]`, which GitHub shows as well.
- **Diagrams**: Pick **Diagram** in the insert menu and describe a flowchart, sequence or other diagram as text, in the language of [Mermaid](https://mermaid.js.org/intro/). Mind maps, architecture diagrams and formulas are left out to keep the app small.
- **Outline**: **Outline** at the top of a page lists its headings, to jump to one. On a phone it is in the page's menu.
- **Tasks**: **Tasks** in the sidebar lists the open checkboxes of all pages of a space, or of every space. Ticking one there ticks it in its page.
- **Automatic saving**: Changes are saved when you pause typing. If the same page is changed in two tabs at once, both versions are kept.
- **Rich paste**: Paste from web pages, Word or Google Docs and keep the headings, lists, tables, links and images. To paste plain text, use Ctrl+Shift+V, or Cmd+Shift+V on a Mac.
- **Images**: Paste, drop or insert them. They are stored with your pages, so they work offline. An image from another site stays a link when that site does not allow downloading it.
- **Links between pages**: Type `[[` to link to a page or create one. Links keep working when a page is renamed or moved, and each page lists the pages that link to it. The text of a link does not change when the page is renamed.
- **Search**: Press Ctrl+K, or Cmd+K on a Mac, to search the titles, text and tags of every space. Choose tags to narrow it down. With text selected in the editor, the same keys make it a link.
- **Page details**: Each page has tags, dates and a source, which can be a web address. Click a tag to find the pages that have it. The dates and source are under **Dates and source** in the page's menu.
- **Favourites and recent pages**: Star a page to keep it at the top of the sidebar. The pages you opened last are in the search and on the start screen.
- **Light, dark and small screens**: The app follows the light or dark mode of the device, or the one picked in **Settings and backup**. On phones the sidebar opens from the menu button, and search and **New page** stay at the top.
- **Templates**: Start with meeting notes, a decision or a how-to, from **New page**. To add your own, pick **Use as a template** in a page's menu. It is then offered in every space, and its checkboxes are not listed as tasks.
- **Import**: Press **New page** to pick files, a folder or a zip. You can also drop them anywhere on the page, or paste HTML source. Pages can be `.html`, `.htm`, `.md`, `.markdown` or `.txt`. HTML is converted to Markdown, and a `.txt` file only if it contains HTML. Folders become nested pages, and links and images between the files keep working.
- **Import from Confluence**: Export a space as HTML in Confluence, and import the zip. The page hierarchy, images, code blocks, colored panels and task lists are kept. Comments and attachments other than images are not.
- **Offline**: After the first visit the app opens and works without a connection. It can be installed from the browser, with **Install app** in the settings or the browser's own menu. New versions load only when you agree to it.
- **Version history**: While you change a page, a version is kept about every ten minutes, and when you start again after a break. Open **History** in a page's menu to compare versions with the page as it is now or with the version before, and to restore one. Every version of the last day is kept, then one a day for a month, then one a week.
- **Trash**: Deleted pages and spaces can be restored until you delete them permanently.
- **Export**: **Export** on a page copies or downloads its Markdown. **Space options** on a space's home downloads the space as a zip with subpages in folders. Images are included, and links lead to the exported files. The title, tags, source and dates are written at the top of each file as YAML front matter, which importing reads back. The update date becomes the day of the import.
- **Read-only website**: **Export as website** in **Space options** downloads it as a zip of web pages. They work on any web server, or by opening `index.html` from a folder, follow light and dark mode, and have a search. Only the search page contains a script.
- **Backup**: In **Settings and backup**, download everything as one zip, and restore it next to, or in place of, what you have.

## Code

- `src/db`: every read and write of IndexedDB. Each operation is one transaction.
- `src/store`: the state of a tab, automatic saving, and keeping tabs in step.
- `src/utils`: conversion, import, export, backup, and the page tree.
- `src/components`: the interface.

## Components

### MDEditor

The main component of the application, responsible for rendering the Markdown editor and integrating various plugins for enhanced functionality.

- **Location**: [src/components/globals/MDEditor.tsx](src/components/globals/MDEditor.tsx)
- **Key Features**:
  - Dynamic plugin integration
  - Markdown content editing and viewing
  - Custom toolbar for Markdown formatting

### UI Components

#### Theme Customization

Customizes the appearance of the editor and its components using Material-UI's theme customization capabilities.

- **Location**: [src/components/ui/theme/index.ts](src/components/ui/theme/index.ts)
- **Key Features**:
  - Light and dark colors, with code colors in [codeMirror.ts](src/components/ui/theme/codeMirror.ts)
  - Customized button styles
  - The look of page text, shared by the editor and previews

## Getting Started

To get started with HTMLtoMD, follow these steps:

1. Clone the repository to your local machine.
2. Install the dependencies by running `pnpm install`.
3. Start the development server with `pnpm start`.

## Building and Deployment

To build the project for production, run `pnpm build`. This will generate a production-ready build in the `dist` directory.

## Checks

The offline copy only exists in the production build. To try it, run `pnpm build` and `pnpm preview`.

Run `pnpm test` for the unit tests and `pnpm lint` for the linter.

## Contributing

Contributions to HTMLtoMD are welcome! Please refer to the project's issues tab on GitHub to find areas where you can help.

## License

This project is licensed under the MIT License.

## Acknowledgments

- This project uses @vitejs/plugin-react and @vitejs/plugin-react-swc for Fast Refresh capabilities.
- ESLint configuration can be expanded as described in the README for production applications.
