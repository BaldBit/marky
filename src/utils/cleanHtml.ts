const select = (root: Element, selector: string) => Array.from(root.querySelectorAll<HTMLElement>(selector));

const rename = (element: Element, tagName: string) => {
  const replacement = element.ownerDocument.createElement(tagName);
  replacement.append(...element.childNodes);
  element.replaceWith(replacement);
  return replacement;
};

const unwrap = (element: Element) => element.replaceWith(...element.childNodes);

const getStyle = (element: Element) => (element.getAttribute('style') ?? '').toLowerCase();

const NOT_CONTENT = 'script, style, noscript, template, title, meta, link, button, svg, .toc-macro, [hidden]';

/** Google Docs and Word write bold and italic as styles of a span, or wrap everything in a <b> that is not bold. */
const styleToTags = (root: Element) => {
  select(root, 'b, strong').forEach((element) => {
    if (/font-weight:\s*(normal|400)/.test(getStyle(element))) unwrap(element);
  });

  select(root, 'span').forEach((span) => {
    if (!span.textContent?.trim()) return;

    const style = getStyle(span);
    const wrap = (tagName: string) => {
      const tag = span.ownerDocument.createElement(tagName);
      tag.append(...span.childNodes);
      span.append(tag);
    };
    if (/font-style:\s*italic/.test(style) && !span.closest('i, em')) wrap('em');
    if (/font-weight:\s*(bold|[6-9]00)/.test(style) && !span.closest('b, strong, h1, h2, h3, h4, h5, h6, th')) {
      wrap('strong');
    }
  });

  select(root, 'span, font').forEach(unwrap);
  // "**a****b**" is not bold, so adjacent tags have to become one.
  select(root, 'strong, b, em, i').forEach((element) => {
    while (element.nextSibling?.nodeName === element.nodeName) {
      element.append(...element.nextSibling.childNodes);
      element.nextSibling.remove();
    }
  });
};

/** Word writes lists as paragraphs, with the level in a style and the bullet or number as text. */
const convertWordLists = (root: Element) => {
  const getLevel = (element: Element | null) =>
    element?.nodeName === 'P' ? Number(/mso-list:[^;]*\blevel(\d+)/.exec(getStyle(element))?.[1] ?? 0) : 0;

  select(root, 'p').forEach((first) => {
    // Paragraphs that were already moved into a list are no longer in place.
    if (!first.isConnected || !getLevel(first)) return;

    const lists: { level: number; list: Element }[] = [];
    let next: Element | null = first;

    while (next && getLevel(next)) {
      const paragraph: Element = next;
      next = paragraph.nextElementSibling;
      const level = getLevel(paragraph);
      const marker = Array.from(paragraph.querySelectorAll('span')).find((span) =>
        /mso-list:\s*ignore/.test(getStyle(span))
      );
      const isOrdered = /^\s*\(?\w{1,5}[.)]/.test(marker?.textContent ?? '');
      marker?.remove();

      while (lists.length && lists[lists.length - 1].level > level) lists.pop();
      if (!lists.length || lists[lists.length - 1].level < level) {
        const list = root.ownerDocument.createElement(isOrdered ? 'ol' : 'ul');
        const parentItem = lists[lists.length - 1]?.list.lastElementChild;
        if (parentItem) parentItem.append(list);
        else paragraph.before(list);
        lists.push({ level, list });
      }

      const item = root.ownerDocument.createElement('li');
      item.append(...paragraph.childNodes);
      lists[lists.length - 1].list.append(item);
      paragraph.remove();
    }
  });
};

/** Google Docs and others put a nested list next to the item it belongs to, instead of inside. */
const nestLists = (root: Element) =>
  select(root, 'ul > ul, ul > ol, ol > ul, ol > ol').forEach((list) => {
    if (list.previousElementSibling?.nodeName === 'LI') list.previousElementSibling.append(list);
  });

const convertConfluence = (root: Element) => {
  select(root, '.confluence-information-macro').forEach((panel) => {
    const [, kind] = /confluence-information-macro-(note|tip|warning)/.exec(panel.className) ?? [];
    // Confluence calls its yellow panel a note, and its red one a warning.
    const type = { note: 'warning', tip: 'tip', warning: 'caution' }[kind] ?? 'note';
    rename(panel, 'blockquote').dataset.note = type;
  });
  select(root, '.panel:not(.code)').forEach((panel) => rename(panel, 'blockquote'));
  select(root, '.codeHeader').forEach((header) => rename(header, 'p'));
  select(root, 'img.emoticon').forEach((image) =>
    image.replaceWith(image.getAttribute('data-emoji-fallback') ?? image.getAttribute('alt') ?? '')
  );
  select(root, 'ul.inline-task-list > li').forEach((item) => {
    const checkbox = root.ownerDocument.createElement('input');
    checkbox.setAttribute('type', 'checkbox');
    if (item.classList.contains('checked')) checkbox.setAttribute('checked', '');
    item.prepend(checkbox);
  });
};

const isUnsafeUrl = (url: string) =>
  // Browsers skip spaces and control characters in the protocol.
  // eslint-disable-next-line no-control-regex
  /^(javascript|vbscript|data):/i.test(url.replace(/[\u0000-\u0020]/g, ''));

/** Turns the markup that Word, Google Docs, Confluence and web pages produce into plain, meaningful HTML. */
export const cleanHtml = (root: HTMLElement) => {
  select(root, NOT_CONTENT).forEach((element) => element.remove());
  select(root, '[style]').forEach((element) => {
    if (/display:\s*none/.test(getStyle(element))) element.remove();
  });
  select(root, 'a[href]').forEach((link) => {
    if (isUnsafeUrl(link.getAttribute('href') ?? '')) link.removeAttribute('href');
  });

  select(root, 'p.MsoTitle').forEach((title) => rename(title, 'h1'));
  convertWordLists(root);
  // Tags such as <o:p>, which only Word knows.
  select(root, '*')
    .filter((element) => element.nodeName.includes(':'))
    .forEach(unwrap);
  convertConfluence(root);
  nestLists(root);
  // A lone paragraph in an item would put blank lines between the items.
  select(root, 'li > p:first-child')
    .filter((paragraph) => !paragraph.parentElement?.querySelector(':scope > p ~ p'))
    .forEach(unwrap);
  styleToTags(root);
};
