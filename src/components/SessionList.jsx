import { useState } from 'react';
import {
  Box,
  IconButton,
  List,
  Tooltip,
  Typography,
} from '@mui/material';
import ChatIcon from '@mui/icons-material/Chat';
import DeleteIcon from '@mui/icons-material/Delete';
import ConfirmDeleteDialog from './ConfirmDeleteDialog';
import NavItem from './NavItem';

function getSessionTitle(session) {
  return (
    session.name ||
    session.title ||
    `Session ${session.id}`
  );
}

export default function SessionList({
  sessions = [],
  onNavigate,
  onDeleteSession,
}) {
  // The dialog keeps its session while it fades out, so the text does not vanish early.
  const [selectedSession, setSelectedSession] = useState(null);
  const [confirming, setConfirming] = useState(false);

  const dialog = (
    <ConfirmDeleteDialog
      open={confirming}
      title="Delete session?"
      onClose={() => setConfirming(false)}
      onDelete={() => onDeleteSession?.(selectedSession.id)}
    >
      This will permanently delete{' '}
      <Box component="bdi" sx={{ color: 'text.primary', fontWeight: 600 }}>
        {selectedSession && getSessionTitle(selectedSession)}
      </Box>
      , including its chat messages, documents, and indexed vector data.
    </ConfirmDeleteDialog>
  );

  if (!sessions.length) {
    return (
      <>
        <Typography
          variant="body2"
          color="textSecondary"
          sx={{
            px: 1,
          }}
        >
          No conversations yet.
        </Typography>
        {dialog}
      </>
    );
  }

  return (
    <>
      <List
        disablePadding
        sx={{
          display: 'flex',
          flexDirection: 'column',
          gap: 0.5,
        }}
      >
        {sessions.map((session) => (
          <Box
            component="li"
            key={session.id}
            sx={{
              position: 'relative',

              '&:hover .session-delete-button': {
                opacity: 1,
                pointerEvents: 'auto',
              },

              '&:focus-within .session-delete-button': {
                opacity: 1,
                pointerEvents: 'auto',
              },
            }}
          >
            <NavItem
              to={`/chat/${session.id}`}
              icon={<ChatIcon />}
              label={getSessionTitle(session)}
              onClick={onNavigate}
              sx={{ pr: 5 }}
            />

            <Tooltip title="Delete session">
              <IconButton
                className="session-delete-button"
                size="small"
                onClick={() => {
                  setSelectedSession(session);
                  setConfirming(true);
                }}
                aria-label={`Delete ${getSessionTitle(session)}`}
                sx={{
                  position: 'absolute',
                  top: '50%',
                  right: 7,
                  zIndex: 1,
                  opacity: {
                    xs: 1,
                    md: 0,
                  },
                  pointerEvents: {
                    xs: 'auto',
                    md: 'none',
                  },
                  color: 'text.secondary',
                  transform: 'translateY(-50%)',
                  transition:
                    'opacity 0.2s ease, color 0.2s ease, background-color 0.2s ease',

                  '&:hover': {
                    color: 'error.light',
                    backgroundColor:
                      'rgba(244, 67, 54, 0.1)',
                  },
                }}
              >
                <DeleteIcon sx={{ fontSize: 17 }} />
              </IconButton>
            </Tooltip>
          </Box>
        ))}
      </List>
      {dialog}
    </>
  );
}
