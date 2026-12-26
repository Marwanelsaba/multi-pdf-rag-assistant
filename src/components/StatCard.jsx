import { Box, Paper, Typography } from '@mui/material';
import { tokens } from '../theme/theme';

export default function StatCard({ icon, label, value, detail, share }) {
  return (
    <Paper sx={{ p: { xs: 1.75, sm: 2.25 }, minWidth: 0, boxShadow: 'none' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: tokens.textSecondary, '& svg': { fontSize: 18 } }}>
        {icon}
        <Typography variant="body2" component="span" sx={{ lineHeight: 1.4 }}>{label}</Typography>
      </Box>

      <Typography component="p" sx={{ mt: 1, fontSize: 28, fontWeight: 650, lineHeight: 1.2, letterSpacing: '-0.02em' }}>
        {value}
      </Typography>

      {share != null && (
        <Box
          aria-hidden="true"
          sx={{ mt: 1, height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: tokens.chartTrack }}
        >
          <Box sx={{ width: `${share * 100}%`, height: '100%', borderRadius: 3, backgroundColor: tokens.chartAccent }} />
        </Box>
      )}

      <Typography variant="caption" sx={{ display: 'block', mt: 0.75, lineHeight: 1.45 }}>{detail}</Typography>
    </Paper>
  );
}
