import { ReactNode } from 'react';
import { Box, ButtonBase, Typography } from '@mui/material';
import ArticleIcon from '@mui/icons-material/ArticleRounded';

import { useCreatePage } from '@hooks/useCreatePage';
import { useTemplates } from '@hooks/useTemplates';
import { Action } from '@ui/ActionMenu';
import { tint } from '@ui/theme';

export type ImportOption = Action & { detail: string };

type Option = { label: string; detail: string; icon: ReactNode; onClick: () => void };

type Props = { spaceId: string; importOptions: ImportOption[]; onPick?: () => void };

/** Every way to make a page: empty, from a template, or from something that exists. */
export default function NewPageOptions({ spaceId, importOptions, onPick }: Props) {
  const createPage = useCreatePage();
  const templates = useTemplates();
  const location = { spaceId, parentId: null };

  const toOption = ({ label, detail, Icon, create }: typeof templates[number]) => ({
    label,
    detail,
    icon: <Icon />,
    onClick: () => createPage(location, create()),
  });
  const ownTemplates = templates.filter(({ isOwn }) => isOwn);

  const groups: { title: string; options: Option[]; hint?: string }[] = [
    {
      title: 'Start writing',
      options: [
        {
          label: 'Blank page',
          detail: 'Start from nothing',
          icon: <ArticleIcon />,
          onClick: () => createPage(location),
        },
        ...templates.filter(({ isOwn }) => !isOwn).map(toOption),
      ],
      hint: ownTemplates.length
        ? undefined
        : 'To add a template of your own, open the “…” menu of a page and pick “Use as a template”.',
    },
    ...(ownTemplates.length ? [{ title: 'Your templates', options: ownTemplates.map(toOption) }] : []),
    { title: 'Bring in what you have', options: importOptions.map((option) => ({ icon: null, ...option })) },
  ];

  return (
    <>
      {groups.map(({ title, options, hint }) => (
        <Box key={title} component="section" sx={{ '& + &': { mt: 3 } }}>
          <Typography component="h2" fontWeight={700} mb={1}>
            {title}
          </Typography>
          <Box display="grid" gap={1} gridTemplateColumns={{ sm: '1fr 1fr' }}>
            {options.map(({ label, detail, icon, onClick }, index) => (
              <ButtonBase
                key={`${index}-${label}`}
                autoFocus={!!onPick && title === groups[0].title && index === 0}
                onClick={() => {
                  onPick?.();
                  onClick();
                }}
                sx={{
                  justifyContent: 'flex-start',
                  gap: 1.5,
                  px: 1.75,
                  py: 1.25,
                  minHeight: 64,
                  borderRadius: 1,
                  textAlign: 'left',
                  backgroundColor: tint(5),
                  '&:hover': { backgroundColor: tint(10) },
                  '& > svg': { color: 'primary.main' },
                }}
              >
                {icon}
                <Box component="span" minWidth={0} sx={{ overflowWrap: 'anywhere' }}>
                  <Typography component="span" display="block" fontWeight={600}>
                    {label}
                  </Typography>
                  <Typography component="span" display="block" variant="body2" color="text.secondary">
                    {detail}
                  </Typography>
                </Box>
              </ButtonBase>
            ))}
          </Box>
          {hint && (
            <Typography variant="body2" color="text.secondary" mt={1}>
              {hint}
            </Typography>
          )}
        </Box>
      ))}
    </>
  );
}
