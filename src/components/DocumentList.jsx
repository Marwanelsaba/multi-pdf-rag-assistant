import {
  Box,
  Paper,
  Tooltip,
  Typography,
} from '@mui/material';
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined';
import { formatCount, formatDate } from '../utils/format';
import { tokens } from '../theme/theme';

export default function DocumentList({ documents = [] }) {
  if (!documents.length) {
    return (
      <Paper
        sx={{
          p: 3,
          textAlign: 'center',
          backgroundColor: tokens.surface,
          boxShadow: 'none',
        }}
      >
        <Typography
          variant="body2"
          color="textSecondary"
        >
          No documents uploaded to this session yet.
        </Typography>
      </Paper>
    );
  }

  return (
    <Box
      sx={{
        display: 'grid',
        gap: 1.5,
        gridTemplateColumns: 'minmax(0, 1fr)',
      }}
    >
      {documents.map((document) => {
        const metadata = [
          document.page_count != null &&
            formatCount(document.page_count, 'page'),
          document.chunk_count != null &&
            formatCount(document.chunk_count, 'chunk'),
          document.upload_date &&
            formatDate(document.upload_date),
        ]
          .filter(Boolean)
          .join(' · ');

        return (
          <Paper
            key={document.id}
            sx={{
              p: 2,
              minHeight: 76,
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              backgroundColor: tokens.surface,
              transition:
                'border-color 0.2s ease, background-color 0.2s ease, transform 0.2s ease',

              '&:hover': {
                borderColor: tokens.borderStrong,
                backgroundColor: tokens.surfaceRaised,
                transform: 'translateY(-1px)',
              },
            }}
          >
            <Box
              sx={{
                width: 42,
                height: 42,
                flexShrink: 0,
                display: 'grid',
                placeItems: 'center',
                borderRadius: '11px',
                color: tokens.accent,
                backgroundColor: tokens.accentSoft,
                border: `1px solid ${tokens.accentBorder}`,

                '& svg': {
                  fontSize: 21,
                },
              }}
            >
              <PictureAsPdfOutlinedIcon />
            </Box>

            <Box
              sx={{
                flex: 1,
                minWidth: 0,
              }}
            >
              <Tooltip
                title={document.filename}
                placement="top-start"
              >
                <Typography
                  noWrap
                  sx={{
                    color: 'text.primary',
                    fontSize: 14.5,
                    fontWeight: 600,
                    lineHeight: 1.4,
                  }}
                >
                  {document.filename}
                </Typography>
              </Tooltip>

              {metadata && (
                <Typography
                  variant="caption"
                  color="textSecondary"
                  sx={{
                    display: 'block',
                    mt: 0.35,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    fontFamily:
                      '"JetBrains Mono Variable", monospace',
                  }}
                >
                  {metadata}
                </Typography>
              )}
            </Box>
          </Paper>
        );
      })}
    </Box>
  );
}