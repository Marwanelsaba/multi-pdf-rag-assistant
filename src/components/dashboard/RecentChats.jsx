import { Box, ListItemButton, Typography } from '@mui/material';
import ChatIcon from '@mui/icons-material/Chat';
import { Link } from 'react-router-dom';
import { formatCount, formatRecent } from '../../utils/format';
import { tokens } from '../../theme/theme';
import Panel from './Panel';

export default function RecentChats({ chats }) {
  return (
    <Panel title="Continue where you left off">
      <Box component="ul" sx={{ m: 0, mx: -1, p: 0, listStyle: 'none' }}>
        {chats.map((chat) => (
          <li key={chat.id}>
            <ListItemButton
              component={Link}
              to={`/chat/${chat.id}`}
              sx={{ px: 1, py: 1.25, gap: 1.5, alignItems: 'flex-start', borderRadius: 2 }}
            >
              <ChatIcon sx={{ mt: 0.4, fontSize: 16, flexShrink: 0, color: tokens.accent }} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 2 }}>
                  <Typography noWrap sx={{ fontSize: 14.5, fontWeight: 600 }}><bdi>{chat.name}</bdi></Typography>
                  <Typography variant="caption" sx={{ flexShrink: 0 }}>{formatRecent(chat.last_activity)}</Typography>
                </Box>
                <Typography variant="body2" noWrap><bdi>{chat.last_question ?? 'No questions yet'}</bdi></Typography>
                <Typography variant="caption">
                  {chat.documents ? formatCount(chat.documents, 'document') : 'No documents yet'}
                  {chat.questions > 0 && ` · ${formatCount(chat.questions, 'question')}`}
                </Typography>
              </Box>
            </ListItemButton>
          </li>
        ))}
      </Box>
    </Panel>
  );
}
