import { Box, Button, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { formatRecent } from '../../utils/format';
import { tokens } from '../../theme/theme';
import Panel from './Panel';

export default function UnansweredQuestions({ questions }) {
  return (
    <Panel
      title="Questions without an answer"
      description="No supporting passage was found in your PDFs. Ask again in other words, or add a PDF about the topic."
    >
      <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
        {questions.map((item) => (
          <Box
            component="li"
            key={`${item.session_id}-${item.question}`}
            sx={{
              py: 1.25,
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              '& + li': { borderTop: `1px solid ${tokens.border}` },
              '&:last-child': { pb: 0 },
            }}
          >
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography
                title={item.question}
                sx={{
                  display: '-webkit-box',
                  overflow: 'hidden',
                  overflowWrap: 'anywhere',
                  WebkitBoxOrient: 'vertical',
                  WebkitLineClamp: 2,
                  fontSize: 14,
                  lineHeight: 1.5,
                }}
              >
                <bdi>{item.question}</bdi>
              </Typography>
              <Typography variant="caption" noWrap sx={{ display: 'block' }}>
                <bdi>{item.session_name}</bdi>
                {item.asked_at && ` · ${formatRecent(item.asked_at)}`}
              </Typography>
            </Box>
            <Button
              component={Link}
              to={`/chat/${item.session_id}`}
              state={{ question: item.question }}
              variant="outlined"
              size="small"
              aria-label={`Ask again: ${item.question.slice(0, 100)}`}
              sx={{ flexShrink: 0, minHeight: 34 }}
            >
              Ask again
            </Button>
          </Box>
        ))}
      </Box>
    </Panel>
  );
}
