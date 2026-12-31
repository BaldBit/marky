import CheckIcon from '@mui/icons-material/CheckRounded';

import { useStore } from '@store';
import { Page } from '@type/workspace.types';
import { getStatuses } from '@utils/board';
import { getLivePages } from '@utils/pageTree';
import ActionMenu from '@ui/ActionMenu';

type Props = { page: Page; label: string; text: string };

/** Sets the status of a page, which is its column on the board. */
export default function StatusMenu({ page, label, text }: Props) {
  const { spaces, pages, workspace } = useStore();
  const space = spaces.find((item) => item.id === page.spaceId);
  if (!space) return null;

  const setStatus = (status?: string) => workspace.updateDetails(page.id, { status });

  return (
    <ActionMenu
      label={label}
      text={text}
      actions={[
        ...getStatuses(space, getLivePages({ spaces, pages })).map((status) => ({
          label: status,
          icon: page.status === status ? <CheckIcon fontSize="small" /> : <span />,
          onClick: () => setStatus(status),
        })),
        ...(page.status ? [{ label: 'No status', icon: <span />, onClick: () => setStatus(undefined) }] : []),
      ]}
    />
  );
}
