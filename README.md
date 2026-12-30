# HTMLtoMD Editor Documentation

## Overview

HTMLtoMD is a wiki that runs entirely in the browser. Pages are organised in spaces, written in Markdown, and can be made from existing HTML. There is no server: everything is stored in the browser's IndexedDB and is never uploaded. It is built with React, TypeScript, and Vite.

Because the pages are only in your browser, clearing the site's data deletes them. Use **Back up** regularly.

## Features

- **Spaces and pages**: Pages can be nested. Drag them in the sidebar, or use **Move…** in a page's menu, which can also move them to another space. Every page has its own address.
- **Editing**: Edit as rich text or as Markdown source. The diff view compares with the page as it was when you opened it.
- **Automatic saving**: Changes are saved when you pause typing. If the same page is changed in two tabs at once, both versions are kept.
- **Rich paste**: Paste from web pages, Word or Google Docs and keep the headings, lists, tables, links and images. To paste plain text, use Ctrl+Shift+V, or Cmd+Shift+V on a Mac.
- **Images**: Paste, drop or insert them. They are stored with your pages, so they work offline. An image from another site stays a link when that site does not allow downloading it.
- **Links between pages**: Type `[[` to link to a page or create one. Links keep working when a page is renamed or moved, and each page lists the pages that link to it. The text of a link does not change when the page is renamed.
- **Search**: Press Ctrl+K, or Cmd+K on a Mac, to search the titles, text and tags of every space. Choose tags to narrow it down. With text selected in the editor, the same keys make it a link.
- **Page details**: Each page has tags, dates and a source, which can be a web address. Click a tag to find the pages that have it.
- **Favourites and recent pages**: Star a page to keep it at the top of the sidebar. The pages you opened last are in the search and on the start screen.
- **Templates**: Start with meeting notes, a decision or a how-to, from the arrow next to **Create**.
- **Import**: Pick files, a folder or a zip, drop them anywhere on the page, or paste HTML source. Pages can be `.html`, `.htm`, `.md`, `.markdown` or `.txt`. HTML is converted to Markdown, and a `.txt` file only if it contains HTML. Folders become nested pages, and links and images between the files keep working.
- **Import from Confluence**: Export a space as HTML in Confluence, and import the zip. The page hierarchy, images, code blocks and task lists are kept. Comments and attachments other than images are not.
- **Offline**: After the first visit the app opens and works without a connection. It can be installed from the browser, with **Install app** or the browser's own menu. New versions load only when you agree to it.
- **Version history**: While you change a page, a version is kept about every ten minutes, and when you start again after a break. Open **History** on a page to compare versions with the page as it is now or with the version before, and to restore one. Every version of the last day is kept, then one a day for a month, then one a week.
- **Trash**: Deleted pages and spaces can be restored until you delete them permanently.
- **Export**: Copy the Markdown, download one page, or download a space as a zip with subpages in folders. Images are included, and links lead to the exported files. The title, tags, source and dates are written at the top of each file as YAML front matter, which importing reads back. The update date becomes the day of the import.
- **Read-only website**: **Export as website** in a space's menu downloads it as a zip of web pages. They work on any web server, or by opening `index.html` from a folder, and contain no scripts.
- **Backup**: Download everything as one zip, and restore it next to, or in place of, what you have.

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
  - Customized button styles
  - List item and dialog action styling
  - Chip component variants for tags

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
