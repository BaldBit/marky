<p align="center">
  <a href="https://baldbit.github.io/marky/"><img src="docs/images/banner.webp" alt="Marky, the wiki that lives in your browser" width="100%"></a>
</p>

<p align="center">
  <b>Write, organize and find everything you know, without an account, a server or a connection.</b><br>
  Marky is a wiki like Confluence that runs entirely in your browser. Your pages never leave your device.
</p>

<p align="center">
  <a href="https://baldbit.github.io/marky/"><b>Open Marky</b></a> ·
  <a href="https://baldbit.github.io/marky/welcome/">Take the tour</a> ·
  <a href="docs/features.md">All features</a> ·
  <a href="https://github.com/BaldBit/marky/issues">Report a problem</a>
</p>

<p align="center">
  <a href="https://github.com/sponsors/BaldBit"><img src="docs/images/sponsor.svg" alt="Sponsor BaldBit on GitHub" height="40"></a>
</p>

## Why Marky

- **Nothing to set up.** Open the page and write. There is no sign-up and nothing to host.
- **Private by design.** Pages are stored in your browser, and are never uploaded. Lock the sensitive ones with a password.
- **Works offline.** After the first visit it opens without a connection. Install it, and it behaves like any other app.
- **No lock-in.** Pages are Markdown. Take them with you at any time as files, a PDF or a finished website.

## Write in Markdown

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/page-dark.webp">
  <img src="docs/images/page-light.webp" alt="A page in Marky with a cover, its outline on the left and comments on the right">
</picture>

Pages and notes are Markdown, kept exactly as you type it, with a live preview beside it. Type `/` for headings, tables, colored notes, diagrams, collapsible sections and templates, and see how each is written. Tab lines up tables and nests lists. Paste from Word, Google Docs or a web page and get Markdown. Comment on any words, and switch to formatted text whenever you like.

## Jot it down

![The notes in Marky on a canvas, in colored groups](docs/images/notes.webp)

Notes are for what is too small for a page. Move them around on a canvas, collect them in colored groups, or see the same notes as a grid or a list. Press Ctrl+/ and type to add one from anywhere, or paste text, a link or an image. When an idea has grown, turn its notes into a page.

## See where everything stands

![The board in Marky, with pages as cards in columns](docs/images/board.webp)

Give pages a status and move them across a board. **Tasks** gathers the open checkboxes of every page and note in one list, with due dates, so that nothing stays hidden in last month's meeting notes. **Calendar** shows the same tasks by month, and dragging one changes its date. A page list, by tag, status or place, keeps itself up to date inside a page.

## Find it again

Press Ctrl+/, or Cmd+/ on a Mac, to search every title, word and tag, or to run a command without the mouse: format the selected text, insert a table, duplicate the page, go to the board. What it offers fits what you are doing. Open two pages side by side to read one while you write in the other. Type `[[` to link pages: links survive renames and moves, and every page shows what links to it. Version history lets you compare and restore earlier versions.

## At home on your phone

<p align="center">
  <img src="docs/images/phone-page.webp" alt="A page on a phone" width="30%">
  &nbsp;
  <img src="docs/images/phone-tasks.webp" alt="The list of tasks on a phone" width="30%">
  &nbsp;
  <img src="docs/images/phone-menu.webp" alt="The menu with all pages on a phone, in dark mode" width="30%">
</p>

The whole app fits small screens, in light and dark mode.

## Coming from Confluence?

Export your space as HTML in Confluence, then drop the zip on Marky. The page hierarchy, images, code blocks, colored panels and task lists come along. Comments and attachments other than images do not. Marky also imports Markdown, HTML and text files, as well as whole folders.

## Good to know

By default your pages are only in your browser, so **clearing the site's data deletes them**. There are three ways to keep them safe:

- **Your own OneDrive or Google Drive**: Marky keeps your pages and settings the same on all your devices, also phones, and still works without a connection. There is no server of ours in between. If you host Marky yourself, set this up once for [OneDrive](docs/onedrive.md) and [Google Drive](docs/google-drive.md).
- **A folder**, in Chrome or Edge on a computer: Marky keeps a backup there by itself. If the folder is in iCloud Drive, Dropbox or Google Drive, it can also keep several computers in sync.
- **A backup file** that you download. Marky reminds you.

There is no working together on a page at the same time.

## Support Marky

Marky is free, without ads or tracking. If it is useful to you, sponsoring helps to keep it going. Starring the repository helps others to find it.

<a href="https://github.com/sponsors/BaldBit"><img src="docs/images/sponsor.svg" alt="Sponsor BaldBit on GitHub" height="40"></a>

## Development

Marky is built with React, TypeScript, Vite, Material UI, [CodeMirror](https://codemirror.net/) and [MDXEditor](https://mdxeditor.dev/).

```bash
git clone https://github.com/BaldBit/marky.git
cd marky
pnpm install
pnpm start
```

| Command        | What it does                                |
| -------------- | ------------------------------------------- |
| `pnpm start`   | Starts the development server               |
| `pnpm test`    | Runs the unit tests                         |
| `pnpm lint`    | Runs the linter                             |
| `pnpm build`   | Builds for production, in `dist`            |
| `pnpm preview` | Serves that build, which also works offline |

Where things are:

- `src/db`: every read and write of IndexedDB. Each operation is one transaction.
- `src/store`: the state of a tab, automatic saving, and keeping tabs in step.
- `src/utils`: conversion, import, export, backup, and the page tree.
- `src/welcome` and `welcome/index.html`: the page that introduces Marky.
- `src/components`: the interface. The editor for Markdown is [MarkdownEditor.tsx](src/components/globals/MarkdownEditor.tsx), its tools are in [markdownTools.ts](src/components/globals/markdownTools.ts), and the one for formatted text is [MDEditor.tsx](src/components/globals/MDEditor.tsx). The colors and text styles are in [the theme](src/components/ui/theme/index.ts).

Contributions are welcome. The [issues](https://github.com/BaldBit/marky/issues) are a good place to start.

## License

[MIT](LICENSE)
