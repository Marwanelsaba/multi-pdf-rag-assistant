import { useId } from 'react';
import { Box, Paper, Typography } from '@mui/material';

export default function Panel({ title, description, action, children, sx }) {
  const titleId = useId();

  return (
    <Paper
      component="section"
      aria-labelledby={titleId}
      sx={{ minWidth: 0, p: { xs: 2, sm: 2.5 }, boxShadow: 'none', ...sx }}
    >
      <Box
        sx={{
          mb: 2,
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 2,
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography id={titleId} variant="subtitle1" component="h2" sx={{ fontWeight: 600, lineHeight: 1.4 }}>
            {title}
          </Typography>
          {description && <Typography variant="body2">{description}</Typography>}
        </Box>
        {action}
      </Box>
      {children}
    </Paper>
  );
}
