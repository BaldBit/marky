import { ToggleButton, ToggleButtonGroup } from '@mui/material';
import DarkModeIcon from '@mui/icons-material/DarkModeOutlined';
import LightModeIcon from '@mui/icons-material/LightModeOutlined';
import SystemIcon from '@mui/icons-material/Contrast';

import { ColorMode } from '@hooks/useColorMode';
import { tint } from '@ui/theme';

export const COLOR_MODES = [
  { value: 'light', label: 'Light', Icon: LightModeIcon },
  { value: 'system', label: 'Same as device', Icon: SystemIcon },
  { value: 'dark', label: 'Dark', Icon: DarkModeIcon },
] as const;

export type ColorModeProps = { colorMode: ColorMode; onColorModeChange: (mode: ColorMode) => void };

export default function ColorModeSwitch({ colorMode, onColorModeChange }: ColorModeProps) {
  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      aria-label="Appearance"
      value={colorMode}
      onChange={(_, mode: ColorMode | null) => mode && onColorModeChange(mode)}
      sx={{
        borderRadius: 999,
        backgroundColor: tint(10),
        '& .MuiToggleButton-root': {
          px: 1.5,
          whiteSpace: 'nowrap',
          border: 0,
          borderRadius: 999,
          color: 'inherit',
          '&:hover': { backgroundColor: tint(10) },
          '&.Mui-selected, &.Mui-selected:hover': { color: 'inherit', backgroundColor: tint(22) },
          '@media (pointer: coarse)': { minHeight: 44 },
        },
      }}
    >
      {COLOR_MODES.map(({ value, label, Icon }) => (
        <ToggleButton key={value} value={value}>
          <Icon sx={{ fontSize: 18, mr: 0.75 }} /> {label}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
