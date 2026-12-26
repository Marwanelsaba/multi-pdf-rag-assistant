import { useRef, useState } from 'react';
import {
  Box,
  LinearProgress,
  Typography,
} from '@mui/material';
import CloudUploadOutlinedIcon from '@mui/icons-material/CloudUploadOutlined';
import { tokens } from '../theme/theme';
import { isPdf } from '../utils/files';

export default function PdfUploader({ upload, onFiles, fillHeight = false }) {
  const inputRef = useRef(null);

  const [dragging, setDragging] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');
  const uploading = starting || Boolean(upload?.filename);

  let title = 'Drop PDFs here';
  let detail = 'or click to browse · multiple files supported';
  if (upload?.filename) {
    title = upload.total > 1 ? `Indexing PDF ${upload.position} of ${upload.total}…` : 'Indexing your PDF…';
    detail = upload.filename;
  } else if (starting) {
    title = 'Starting a new chat…';
    detail = 'This can take a moment while other PDFs are being indexed';
  }

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || []);

    if (uploading) {
      return;
    }

    if (!files.some(isPdf)) {
      setError('Only PDF files are supported.');
      return;
    }

    setError('');
    setStarting(true);

    try {
      await onFiles(files);
    } catch (requestError) {
      setError(requestError.message || 'Unable to start the upload. Please try again.');
    } finally {
      setStarting(false);
    }
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);

    if (!uploading) {
      handleFiles(event.dataTransfer.files);
    }
  };

  const handleDragOver = (event) => {
    event.preventDefault();

    if (!uploading) {
      setDragging(true);
    }
  };

  const handleKeyDown = (event) => {
    if (
      (event.key === 'Enter' || event.key === ' ') &&
      !uploading
    ) {
      event.preventDefault();
      inputRef.current?.click();
    }
  };

  return (
    <Box sx={fillHeight ? { flex: 1, display: 'flex', flexDirection: 'column' } : undefined}>
      <Box
        role="button"
        tabIndex={uploading ? -1 : 0}
        aria-busy={uploading}
        onClick={() => {
          if (!uploading) {
            inputRef.current?.click();
          }
        }}
        onKeyDown={handleKeyDown}
        onDragOver={handleDragOver}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        sx={{
          p: {
            xs: 4,
            md: 5,
          },
          ...(fillHeight && { flex: 1, display: 'grid', alignContent: 'center' }),
          textAlign: 'center',
          cursor: uploading ? 'progress' : 'pointer',
          borderRadius: fillHeight ? 1 : 4,
          border: `1.5px dashed ${
            dragging ? tokens.accent : tokens.borderStrong
          }`,
          backgroundColor: dragging
            ? tokens.accentSoft
            : tokens.surface,
          boxShadow: dragging ? tokens.glow : 'none',
          backdropFilter: 'blur(14px)',
          transition: 'all 0.2s ease',
          outline: 'none',

          '&:hover, &:focus-visible': {
            borderColor: tokens.accentBorder,
            backgroundColor: dragging
              ? tokens.accentSoft
              : tokens.surfaceRaised,
          },
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          hidden
          disabled={uploading}
          onChange={(event) => {
            handleFiles(event.target.files);

            // Allow selecting the same file again later.
            event.target.value = '';
          }}
        />

        <Box
          sx={{
            width: 52,
            height: 52,
            mx: 'auto',
            mb: 2,
            display: 'grid',
            placeItems: 'center',
            borderRadius: '16px',
            color: tokens.accent,
            backgroundColor: tokens.accentSoft,
            border: `1px solid ${tokens.accentBorder}`,
            boxShadow: tokens.glow,
          }}
        >
          <CloudUploadOutlinedIcon />
        </Box>

        <Typography variant="h6" component="p">
          {title}
        </Typography>

        <Typography
          variant="body2"
          color="textSecondary"
          sx={{
            mt: 0.5,
            overflowWrap: 'anywhere',
          }}
        >
          {detail}
        </Typography>

        {uploading && (
          <LinearProgress
            sx={{
              mt: 3,
              mx: 'auto',
              maxWidth: 320,
              height: 4,
              borderRadius: 2,
              backgroundColor: tokens.border,
            }}
          />
        )}
      </Box>

      {!error && upload?.success && (
        <Typography
          variant="caption"
          color="success"
          role="status"
          sx={{
            display: 'block',
            mt: 1,
            px: 1,
            lineHeight: 1.5,
          }}
        >
          {upload.success}
        </Typography>
      )}

      {(error || upload?.error) && (
        <Typography
          variant="caption"
          role="alert"
          sx={{
            display: 'block',
            color: 'error.light',
            mt: 1,
            px: 1,
            lineHeight: 1.5,
          }}
        >
          {error || upload.error}
        </Typography>
      )}
    </Box>
  );
}