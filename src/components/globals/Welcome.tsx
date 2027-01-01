import { ReactNode, useState } from 'react';
import { Box, ButtonBase, ListItemIcon, ListItemText, Menu, MenuItem, Stack, Typography } from '@mui/material';
import ArticleIcon from '@mui/icons-material/ArticleRounded';
import CloudIcon from '@mui/icons-material/CloudOutlined';
import ExploreIcon from '@mui/icons-material/ExploreRounded';
import ImportIcon from '@mui/icons-material/FileOpenRounded';

import { useStore } from '@store';
import { useCloud, useHasCloud } from '@hooks/useCloud';
import { useCreatePage } from '@hooks/useCreatePage';
import { riseIn, tint } from '@ui/theme';
import { usableServices } from '@utils/cloudServices';

import { SERVICE_ICONS } from './CloudSettings';
import { ImportOption } from './NewPageOptions';

/** What a space looks like once there is something in it. */
function Picture() {
  return (
    <Box
      component="svg"
      viewBox="0 0 440 320"
      aria-hidden
      sx={({ palette }) => ({
        width: '100%',
        maxWidth: 460,
        display: 'block',
        color: 'primary.main',
        '& .paper': { fill: palette.background.paper, stroke: palette.divider },
        '& .edge': { fill: 'none', stroke: palette.divider },
        '& .side': { fill: palette.background.default },
        '& .cover-start': { stopColor: palette.primary.dark },
        '& .cover-end': { stopColor: palette.primary.light },
        '& .ink': { fill: palette.text.primary, opacity: 0.75 },
        '& .line': { fill: palette.text.primary, opacity: 0.16 },
        '& .soft': { fill: 'currentColor', opacity: 0.14 },
        '& .strong': { fill: 'currentColor' },
        '& .tick': { fill: 'none', stroke: palette.background.paper, strokeWidth: 2 },
      })}
    >
      <defs>
        <linearGradient id="welcome-cover" x2="1">
          <stop className="cover-start" />
          <stop className="cover-end" offset="1" />
        </linearGradient>
        <clipPath id="welcome-window">
          <rect x="10" y="20" width="380" height="250" rx="16" />
        </clipPath>
      </defs>
      <g clipPath="url(#welcome-window)">
        <rect className="paper" x="10" y="20" width="380" height="250" />
        <rect className="side" x="10" y="20" width="96" height="250" />
        <g fill="#fff">
          <rect x="24" y="38" width="46" height="8" rx="4" />
          <rect x="18" y="64" width="80" height="20" rx="10" opacity="0.18" />
          {[70, 98, 122, 146, 170, 194].map((y, index) => (
            <rect
              key={y}
              x={index > 2 ? 40 : 28}
              y={y}
              width={[52, 44, 56, 36, 42, 30][index]}
              height="7"
              rx="3.5"
              opacity="0.65"
            />
          ))}
        </g>
        <rect x="106" y="20" width="284" height="62" fill="url(#welcome-cover)" />
        <rect className="ink" x="130" y="100" width="130" height="13" rx="6" />
        <rect className="line" x="130" y="128" width="210" height="7" rx="3.5" />
        <rect className="line" x="130" y="143" width="176" height="7" rx="3.5" />
        {[168, 190, 212].map((y, index) => (
          <g key={y}>
            <rect className={index ? 'soft' : 'strong'} x="130" y={y} width="13" height="13" rx="4" />
            {!index && <path className="tick" d={`M133 ${y + 7}l3 3 5-6`} />}
            <rect className="line" x="152" y={y + 3} width={[96, 120, 80][index]} height="7" rx="3.5" />
          </g>
        ))}
      </g>
      <rect className="edge" x="10" y="20" width="380" height="250" rx="16" />
      <g transform="rotate(5 360 215)">
        <rect x="300" y="160" width="116" height="92" rx="10" fill="#ffe9a8" />
        <g fill="#5d4300">
          <rect x="314" y="176" width="64" height="8" rx="4" opacity="0.8" />
          <rect x="314" y="194" width="86" height="6" rx="3" opacity="0.35" />
          <rect x="314" y="207" width="70" height="6" rx="3" opacity="0.35" />
        </g>
      </g>
      <g transform="rotate(-5 290 270)">
        <rect x="236" y="232" width="104" height="70" rx="10" fill="#f7c6d9" />
        <g fill="#6a1035">
          <rect x="250" y="247" width="50" height="8" rx="4" opacity="0.8" />
          <rect x="250" y="264" width="74" height="6" rx="3" opacity="0.35" />
          <rect x="250" y="277" width="56" height="6" rx="3" opacity="0.35" />
        </g>
      </g>
    </Box>
  );
}

type Props = { spaceId: string; importOptions: ImportOption[] };

/** What someone sees who has nothing in Marky yet. */
export default function Welcome({ spaceId, importOptions }: Props) {
  const { workspace } = useStore();
  const createPage = useCreatePage();
  const { connect } = useCloud();
  const hasCloud = useHasCloud();
  const [importMenu, setImportMenu] = useState<HTMLElement | null>(null);
  const [cloudMenu, setCloudMenu] = useState<HTMLElement | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  const handleOnExample = async () => {
    setIsAdding(true);
    await workspace.addExampleSpace();
    setIsAdding(false);
  };

  const choices: { label: string; detail: string; icon: ReactNode; onClick: (anchor: HTMLElement) => void }[] = [
    {
      label: 'Write a page',
      detail: 'Start with an empty one',
      icon: <ArticleIcon />,
      onClick: () => createPage({ spaceId, parentId: null }),
    },
    {
      label: 'Bring in what you have',
      detail: 'Files, folders or an article from a website',
      icon: <ImportIcon />,
      onClick: setImportMenu,
    },
    ...(usableServices.length && hasCloud === false
      ? [
          {
            label: usableServices.length > 1 ? 'Use my cloud storage' : `Use my ${usableServices[0].name}`,
            detail: 'Open the pages you have there, or keep new ones in it',
            icon: <CloudIcon />,
            onClick: (anchor: HTMLElement) =>
              usableServices.length > 1 ? setCloudMenu(anchor) : connect(usableServices[0]),
          },
        ]
      : []),
    {
      label: isAdding ? 'Adding the example…' : 'Explore an example',
      detail: 'A filled space to try everything in',
      icon: <ExploreIcon />,
      onClick: handleOnExample,
    },
  ];

  return (
    <Box
      display="grid"
      gridTemplateColumns={{ md: 'minmax(0, 1fr) minmax(0, 1fr)' }}
      alignItems="center"
      gap={{ xs: 3, md: 6 }}
      sx={{ animation: riseIn }}
    >
      <Box>
        <Typography variant="h1">Your pages, notes and tasks in one place</Typography>
        <Typography color="text.secondary" mt={1.5} mb={3} maxWidth={460}>
          Marky works without an account and without a connection.{' '}
          {hasCloud
            ? 'What you write is saved on this device and in your cloud storage.'
            : 'Everything you write stays in this browser.'}
        </Typography>
        <Stack gap={1}>
          {choices.map(({ label, detail, icon, onClick }, index) => (
            <ButtonBase
              key={index}
              disabled={isAdding}
              onClick={(event) => onClick(event.currentTarget)}
              sx={{
                justifyContent: 'flex-start',
                gap: 2,
                px: 2,
                py: 1.5,
                borderRadius: 2,
                textAlign: 'left',
                ...(index ? { bgcolor: tint(6) } : { bgcolor: 'primary.main', color: 'primary.contrastText' }),
                transition: 'filter 0.15s, background-color 0.15s',
                '&:hover': index ? { bgcolor: tint(11) } : { filter: 'brightness(0.92)' },
                '& > svg': { color: index ? 'primary.main' : 'inherit' },
              }}
            >
              {icon}
              <span>
                <Typography component="span" display="block" fontWeight={700}>
                  {label}
                </Typography>
                <Typography component="span" display="block" variant="body2" sx={{ opacity: 0.85 }}>
                  {detail}
                </Typography>
              </span>
            </ButtonBase>
          ))}
        </Stack>
      </Box>
      <Box display="flex" justifyContent="center" order={{ xs: -1, md: 0 }}>
        <Box width="100%" maxWidth={{ xs: 280, md: 460 }}>
          <Picture />
        </Box>
      </Box>
      <Menu anchorEl={importMenu} open={!!importMenu} onClose={() => setImportMenu(null)}>
        {importOptions.map(({ label, detail, icon, onClick }) => (
          <MenuItem
            key={label}
            onClick={() => {
              setImportMenu(null);
              onClick();
            }}
          >
            <ListItemIcon>{icon}</ListItemIcon>
            <ListItemText primary={label} secondary={detail} />
          </MenuItem>
        ))}
      </Menu>
      <Menu anchorEl={cloudMenu} open={!!cloudMenu} onClose={() => setCloudMenu(null)}>
        {usableServices.map((service) => (
          <MenuItem
            key={service.id}
            onClick={() => {
              setCloudMenu(null);
              connect(service);
            }}
          >
            <ListItemIcon>{SERVICE_ICONS[service.id]}</ListItemIcon>
            <ListItemText primary={service.name} secondary={service.accounts} />
          </MenuItem>
        ))}
      </Menu>
    </Box>
  );
}
