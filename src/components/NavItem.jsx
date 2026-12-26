import { ListItemButton, ListItemText } from '@mui/material';
import { NavLink } from 'react-router-dom';
import { tokens } from '../theme/theme';

export default function NavItem({ to, end = false, icon, label, onClick, sx }) {
  return (
    <ListItemButton
      component={NavLink}
      to={to}
      end={end}
      onClick={onClick}
      sx={{
        minHeight: 42,
        px: 1.25,
        py: 0.9,
        gap: 1.25,
        borderRadius: 2,
        color: tokens.textSecondary,
        border: '1px solid transparent',
        transition:
          'background-color 0.2s, border-color 0.2s, color 0.2s',

        '& svg': {
          flexShrink: 0,
          fontSize: 16,
        },

        '& .MuiListItemText-primary': {
          color: 'inherit',
          fontWeight: 500,
        },

        '&:hover': {
          color: tokens.textPrimary,
          backgroundColor: tokens.surfaceHover,
        },

        '&.active': {
          color: tokens.textPrimary,
          backgroundColor: tokens.accentSoft,
          borderColor: tokens.accentBorder,
        },

        '&.active svg': {
          color: tokens.accent,
        },
        ...sx,
      }}
    >
      {icon}
      <ListItemText
        primary={label}
        slotProps={{
          primary: {
            noWrap: true,
            sx: { fontSize: 14, lineHeight: 1.35 },
          },
        }}
      />
    </ListItemButton>
  );
}
