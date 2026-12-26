import { Box, Typography } from '@mui/material';
import { tokens } from '../../theme/theme';

const STEPS = [
  ['Add your PDFs', 'Drop them above to start a chat about them. You can add more later.'],
  ['Ask a question', 'Use your own words. Follow-up questions work too.'],
  ['Check the source', 'Every answer links to the pages it came from.'],
];

export default function GettingStarted({ children }) {
  return (
    <Box>
      {children}
      <Box
        component="ol"
        sx={{
          m: 0,
          mt: 4,
          p: 0,
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' },
          gap: 3,
          listStyle: 'none',
        }}
      >
        {STEPS.map(([title, description], index) => (
          <Box component="li" key={title} sx={{ display: 'flex', gap: 1.5 }}>
            <Box
              aria-hidden="true"
              sx={{
                width: 28,
                height: 28,
                flexShrink: 0,
                display: 'grid',
                placeItems: 'center',
                borderRadius: '50%',
                color: tokens.accent,
                backgroundColor: tokens.accentSoft,
                border: `1px solid ${tokens.accentBorder}`,
                fontSize: 13,
                fontWeight: 650,
              }}
            >
              {index + 1}
            </Box>
            <Box>
              <Typography component="h2" sx={{ fontSize: 14.5, fontWeight: 600 }}>{title}</Typography>
              <Typography variant="body2">{description}</Typography>
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
