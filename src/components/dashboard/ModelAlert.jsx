import { useState } from 'react';
import { Alert, AlertTitle, Box, Button } from '@mui/material';

function Command({ children }) {
  return (
    <Box
      component="code"
      sx={{ px: 0.75, py: 0.25, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.08)', overflowWrap: 'anywhere' }}
    >
      {children}
    </Box>
  );
}

export default function ModelAlert({ model }) {
  const [checking, setChecking] = useState(false);
  if (model.state !== 'offline' && model.state !== 'missing') return null;

  const handleCheck = async () => {
    setChecking(true);
    await model.refresh();
    setChecking(false);
  };

  return (
    <Alert
      severity="warning"
      action={(
        <Button color="inherit" size="small" disabled={checking} onClick={handleCheck} sx={{ whiteSpace: 'nowrap' }}>
          {checking ? 'Checking…' : 'Check again'}
        </Button>
      )}
      sx={{ mb: 3 }}
    >
      {model.state === 'offline' ? (
        <>
          <AlertTitle sx={{ color: 'inherit' }}>Ollama is not running</AlertTitle>
          Start Ollama to ask questions. You can add PDFs in the meantime.
        </>
      ) : (
        <>
          <AlertTitle sx={{ color: 'inherit' }}>The model {model.model} is not installed</AlertTitle>
          Run <Command>ollama pull {model.model}</Command> in a terminal to ask questions. You can add PDFs in the
          meantime.
        </>
      )}
    </Alert>
  );
}
