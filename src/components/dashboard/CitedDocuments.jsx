import { Box, Tooltip, Typography } from '@mui/material';
import { formatCount } from '../../utils/format';
import { tokens } from '../../theme/theme';
import Panel from './Panel';

const SHOWN = 5;

export default function CitedDocuments({ documents }) {
  const hidden = documents.length - SHOWN;

  return (
    <Panel title="Most cited documents" description="Answers that cite each PDF">
      {documents.length === 0 && (
        <Typography variant="body2" sx={{ py: 3, textAlign: 'center' }}>
          No PDF was cited in this period.
        </Typography>
      )}

      <Box component="ol" sx={{ m: 0, p: 0, display: 'grid', gap: 1.75, listStyle: 'none' }}>
        {documents.slice(0, SHOWN).map((document) => (
          <Box component="li" key={document.id} sx={{ minWidth: 0 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
              <Tooltip title={document.filename} placement="top-start">
                <Typography noWrap sx={{ fontSize: 13.5 }}>{document.filename}</Typography>
              </Tooltip>
              <Typography sx={{ fontSize: 13.5, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                {document.count.toLocaleString()}
              </Typography>
            </Box>
            {/* A single bar has nothing to be compared with. */}
            {documents.length > 1 && (
              <Box
                sx={{
                  mt: 0.75,
                  width: `${(document.count / documents[0].count) * 100}%`,
                  minWidth: 4,
                  height: 8,
                  borderRadius: '0 4px 4px 0',
                  backgroundColor: tokens.chartAccent,
                }}
              />
            )}
          </Box>
        ))}
      </Box>

      {hidden > 0 && (
        <Typography variant="caption" sx={{ display: 'block', mt: 1.75 }}>
          and {formatCount(hidden, 'more document')}
        </Typography>
      )}
    </Panel>
  );
}
