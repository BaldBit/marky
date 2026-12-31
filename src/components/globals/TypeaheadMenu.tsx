import { ReactNode } from 'react';
import { ListItemIcon, ListItemText, MenuItem, MenuList, Paper, Popper } from '@mui/material';
import { LexicalTypeaheadMenuPlugin, MenuOption, MenuTextMatch } from '@lexical/react/LexicalTypeaheadMenuPlugin';
import { TextNode } from 'lexical';

import { dropIn } from '@ui/theme';

export class TypeaheadOption extends MenuOption {
  constructor(key: string, readonly title: string, readonly detail?: string, readonly picture?: ReactNode) {
    super(key);
  }
}

const getCaretRect = () => window.getSelection()?.getRangeAt(0).getBoundingClientRect() ?? new DOMRect();

type Props<T extends TypeaheadOption> = {
  label: string;
  options: T[];
  /** Finds what opens the menu at the end of the text before the cursor. */
  findTrigger: (text: string) => MenuTextMatch | null;
  onQueryChange: (query: string | null) => void;
  onSelect: (option: T, typed: TextNode | null, closeMenu: () => void) => void;
};

/** A menu that opens in the text while something is typed. */
export default function TypeaheadMenu<T extends TypeaheadOption>({
  label,
  options,
  findTrigger,
  onQueryChange,
  onSelect,
}: Props<T>) {
  return (
    <LexicalTypeaheadMenuPlugin<T>
      options={options}
      triggerFn={findTrigger}
      onQueryChange={onQueryChange}
      onSelectOption={onSelect}
      menuRenderFn={(_, { selectedIndex, selectOptionAndCleanUp, setHighlightedIndex }) =>
        options.length ? (
          // The library's own position covers the text when the menu opens upwards.
          <Popper
            open
            anchorEl={{ getBoundingClientRect: getCaretRect }}
            placement="bottom-start"
            sx={{ zIndex: 'modal' }}
          >
            <Paper
              data-typeahead
              elevation={8}
              sx={{
                width: 320,
                maxWidth: '90vw',
                maxHeight: 320,
                overflow: 'auto',
                animation: dropIn,
                my: 0.5,
                border: 1,
                borderColor: 'divider',
              }}
            >
              <MenuList dense aria-label={label}>
                {options.map((option, index) => (
                  <MenuItem
                    key={option.key}
                    ref={option.setRefElement}
                    selected={index === selectedIndex}
                    // The focus has to stay in the text.
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onClick={() => selectOptionAndCleanUp(option)}
                  >
                    {option.picture && <ListItemIcon>{option.picture}</ListItemIcon>}
                    <ListItemText
                      primary={option.title}
                      secondary={option.detail}
                      primaryTypographyProps={{ noWrap: true }}
                      secondaryTypographyProps={{ noWrap: true }}
                    />
                  </MenuItem>
                ))}
              </MenuList>
            </Paper>
          </Popper>
        ) : null
      }
    />
  );
}
