import SaveIcon from '@mui/icons-material/SaveOutlined';
import StatusIcon from '@mui/icons-material/LabelOutlined';

import { useStore } from '@store';
import { OpenPage } from '@store/reducer';
import { useCommands } from '@hooks/useCommands';
import { getStatuses } from '@utils/board';
import { getLivePages } from '@utils/pageTree';

type Props = { page: OpenPage };

/** What can be done with the open page from the search, next to what is in its menus. */
export default function PageCommands({ page }: Props) {
  const { spaces, pages, workspace } = useStore();
  const space = spaces.find((item) => item.id === page.spaceId);
  const group = 'This page';

  const handleOnSave = async () => {
    // When it fails, the workspace says so.
    if (await workspace.save()) workspace.notify('success', 'Saved');
  };

  const statuses = space ? getStatuses(space, getLivePages({ spaces, pages })) : [];
  useCommands([
    { group, title: 'Save', shortcut: 'S', icon: <SaveIcon fontSize="small" />, run: handleOnSave },
    ...statuses
      .filter((status) => status !== page.status)
      .map((status) => ({
        group,
        title: `Set status to ${status}`,
        icon: <StatusIcon fontSize="small" />,
        run: () => workspace.updateDetails(page.id, { status }),
      })),
    ...(page.status
      ? [
          {
            group,
            title: 'Clear the status',
            icon: <StatusIcon fontSize="small" />,
            run: () => workspace.updateDetails(page.id, { status: undefined }),
          },
        ]
      : []),
  ]);

  return null;
}
