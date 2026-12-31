import { ToggleButton, ToggleButtonGroup } from '@mui/material';

import { TaskScope } from '@hooks/useTasks';

type Props = { scope: TaskScope; onChange: (scope: TaskScope) => void };

export default function TaskScopeSwitch({ scope, onChange }: Props) {
  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      color="primary"
      aria-label="Which tasks to show"
      value={scope}
      onChange={(_, value: TaskScope | null) => value && onChange(value)}
    >
      <ToggleButton value="space">This space</ToggleButton>
      <ToggleButton value="all">All spaces</ToggleButton>
    </ToggleButtonGroup>
  );
}
