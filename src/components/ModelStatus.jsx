import { Box, Typography } from '@mui/material';
import { tokens } from '../theme/theme';

const STATES = {
  checking: { color: tokens.textSecondary, label: () => 'Checking model…' },
  ready: { color: tokens.accent, label: (name) => `${name} · ready` },
  missing: { color: 'warning.main', label: () => 'Model not installed' },
  offline: { color: 'error.main', label: () => 'Ollama offline' },
  unknown: { color: 'error.main', label: () => 'Server offline' },
};

export default function ModelStatus({ model }) {
  const { color, label } = STATES[model.state] ?? STATES.unknown;
  const text = label(model.model);

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        px: 1.5,
        py: 1,
        borderRadius: 2,
        border: `1px solid ${tokens.border}`,
        backgroundColor: tokens.surface,
      }}
    >
      <Box
        sx={{
          width: 7,
          height: 7,
          flexShrink: 0,
          borderRadius: '50%',
          backgroundColor: color,
          boxShadow: model.state === 'ready' ? tokens.glow : 'none',
        }}
      />

      <Typography
        variant="caption"
        color="textSecondary"
        role="status"
        title={text}
        noWrap
        sx={{
          fontFamily:
            '"JetBrains Mono Variable", monospace',
        }}
      >
        {text}
      </Typography>
    </Box>
  );
}
