import { useState } from 'react';
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import { tokens } from '../theme/theme';

export default function ConfirmDeleteDialog({ open, title, onClose, onDelete, children }) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const handleClose = () => {
    if (!deleting) {
      setError('');
      onClose();
    }
  };

  const handleConfirm = async () => {
    setDeleting(true);
    setError('');

    try {
      await onDelete();
      onClose();
    } catch (requestError) {
      setError(requestError.message || 'Unable to delete this. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="xs"
      fullWidth
      slotProps={{
        paper: { sx: { backgroundColor: tokens.surfaceRaised, backgroundImage: 'none' } },
      }}
    >
      <DialogTitle>{title}</DialogTitle>

      <DialogContent>
        <DialogContentText color="textSecondary" sx={{ overflowWrap: 'anywhere' }}>
          {children}
        </DialogContentText>

        {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={handleClose} disabled={deleting} color="inherit">
          Cancel
        </Button>

        <Button
          onClick={handleConfirm}
          disabled={deleting}
          color="error"
          variant="contained"
          startIcon={deleting ? <CircularProgress size={16} color="inherit" /> : <DeleteIcon />}
        >
          {deleting ? 'Deleting...' : 'Delete'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
