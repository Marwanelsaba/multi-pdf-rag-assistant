import { useState } from 'react';
import {
  Box,
  Button,
  IconButton,
  InputAdornment,
  Link,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TableSortLabel,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { visuallyHidden } from '@mui/utils';
import DeleteIcon from '@mui/icons-material/Delete';
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined';
import SearchIcon from '@mui/icons-material/Search';
import { Link as RouterLink } from 'react-router-dom';
import { getDocumentUrl } from '../../services/api';
import { formatCount, formatDate, parseTime } from '../../utils/format';
import { tokens } from '../../theme/theme';
import ConfirmDeleteDialog from '../ConfirmDeleteDialog';
import Panel from './Panel';

const ROWS = 8;
const text = (first, second) => first.localeCompare(second, undefined, { numeric: true, sensitivity: 'base' });
const fromTablet = { xs: 'none', md: 'table-cell' };
const COLUMNS = [
  { key: 'filename', label: 'Document', compare: (a, b) => text(a.filename, b.filename) },
  { key: 'session_name', label: 'Chat', width: '24%', compare: (a, b) => text(a.session_name ?? '', b.session_name ?? ''), display: fromTablet },
  { key: 'page_count', label: 'Pages', width: 90, numeric: true, compare: (a, b) => a.page_count - b.page_count, display: fromTablet },
  { key: 'citations', label: 'Citations', width: 110, numeric: true, compare: (a, b) => a.citations - b.citations, display: fromTablet },
  { key: 'upload_date', label: 'Added', width: 150, newestFirst: true, compare: (a, b) => (parseTime(a.upload_date) ?? 0) - (parseTime(b.upload_date) ?? 0), display: fromTablet },
];

export default function DocumentsTable({ documents, onDelete }) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState({ key: 'upload_date', direction: 'desc' });
  const [showAll, setShowAll] = useState(false);
  // The dialog keeps its document while it fades out, so the text does not vanish early.
  const [selected, setSelected] = useState(null);
  const [confirming, setConfirming] = useState(false);

  const query = search.trim().toLocaleLowerCase();
  const matches = documents.filter((document) => (
    `${document.filename}\n${document.session_name ?? ''}`.toLocaleLowerCase().includes(query)
  ));
  const { compare } = COLUMNS.find((column) => column.key === sort.key);
  const sign = sort.direction === 'asc' ? 1 : -1;
  matches.sort((first, second) => sign * compare(first, second) || second.id - first.id);
  const rows = showAll ? matches : matches.slice(0, ROWS);

  const handleSort = ({ key, numeric, newestFirst }) => {
    if (key === sort.key) {
      setSort({ key, direction: sort.direction === 'asc' ? 'desc' : 'asc' });
    } else {
      setSort({ key, direction: numeric || newestFirst ? 'desc' : 'asc' });
    }
  };

  return (
    <Panel
      title="Documents"
      description={documents.length ? undefined : 'PDFs that you add to a chat are listed here.'}
      action={(documents.length > ROWS || search) && (
        <TextField
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search"
          type="search"
          size="small"
          slotProps={{
            htmlInput: { 'aria-label': 'Search documents by name or chat' },
            input: {
              startAdornment: (
                <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment>
              ),
            },
          }}
          sx={{ width: { xs: 180, sm: 240 }, flexShrink: 0 }}
        />
      )}
    >
      {documents.length > 0 && (
        <Table
          size="small"
          sx={{
            tableLayout: 'fixed',
            '& td, & th': { px: 1 },
            // Keep the dates apart from the right-aligned numbers before them.
            '& td:nth-of-type(5), & th:nth-of-type(5)': { pl: 4 },
          }}
        >
          <TableHead>
            <TableRow>
              {COLUMNS.map((column) => (
                <TableCell
                  key={column.key}
                  align={column.numeric ? 'right' : 'left'}
                  sortDirection={sort.key === column.key ? sort.direction : false}
                  sx={{ width: column.width, display: column.display }}
                >
                  <TableSortLabel
                    active={sort.key === column.key}
                    direction={sort.key === column.key ? sort.direction : 'asc'}
                    onClick={() => handleSort(column)}
                  >
                    {column.label}
                  </TableSortLabel>
                </TableCell>
              ))}
              <TableCell sx={{ width: 52, '& span': visuallyHidden }}><span>Delete</span></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((document) => (
              <TableRow key={document.id} hover sx={{ '&:last-child td': { borderBottom: 0 } }}>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
                    <PictureAsPdfOutlinedIcon sx={{ fontSize: 19, flexShrink: 0, color: tokens.accent }} />
                    <Box sx={{ minWidth: 0 }}>
                      <Link
                        href={getDocumentUrl(document)}
                        target="_blank"
                        rel="noreferrer"
                        title={document.filename}
                        underline="hover"
                        noWrap
                        sx={{ display: 'block', color: tokens.textPrimary, fontSize: 14, fontWeight: 600 }}
                      >
                        {document.filename}
                      </Link>
                      <Typography variant="caption" noWrap sx={{ display: { xs: 'block', md: 'none' } }}>
                        {formatCount(document.page_count, 'page')}
                        {' · '}
                        {formatCount(document.citations, 'citation')}
                        {' · '}
                        <bdi>{document.session_name}</bdi>
                      </Typography>
                    </Box>
                  </Box>
                </TableCell>
                <TableCell sx={{ display: fromTablet }}>
                  <Link
                    component={RouterLink}
                    to={`/chat/${document.session_id}`}
                    title={document.session_name}
                    underline="hover"
                    noWrap
                    sx={{ display: 'block', color: tokens.textSecondary }}
                  >
                    <bdi>{document.session_name}</bdi>
                  </Link>
                </TableCell>
                <TableCell align="right" sx={{ display: fromTablet, fontVariantNumeric: 'tabular-nums' }}>
                  {document.page_count.toLocaleString()}
                </TableCell>
                <TableCell align="right" sx={{ display: fromTablet, fontVariantNumeric: 'tabular-nums' }}>
                  {document.citations.toLocaleString()}
                </TableCell>
                <TableCell sx={{ display: fromTablet, color: tokens.textSecondary, whiteSpace: 'nowrap' }}>
                  {formatDate(document.upload_date)}
                </TableCell>
                <TableCell align="right">
                  <Tooltip title="Delete document">
                    <IconButton
                      size="small"
                      onClick={() => {
                        setSelected(document);
                        setConfirming(true);
                      }}
                      aria-label={`Delete ${document.filename}`}
                      sx={{ '&:hover': { color: 'error.light', backgroundColor: 'rgba(244, 67, 54, 0.08)' } }}
                    >
                      <DeleteIcon sx={{ fontSize: 18 }} />
                    </IconButton>
                  </Tooltip>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {documents.length > 0 && matches.length === 0 && (
        <Typography variant="body2" role="status" sx={{ py: 3, textAlign: 'center', overflowWrap: 'anywhere' }}>
          No documents match “{search.trim()}”.
        </Typography>
      )}

      {matches.length > ROWS && (
        <Button size="small" onClick={() => setShowAll(!showAll)} sx={{ mt: 1 }}>
          {showAll ? 'Show fewer' : `Show all ${formatCount(matches.length, 'document')}`}
        </Button>
      )}

      <ConfirmDeleteDialog
        open={confirming}
        title="Delete document?"
        onClose={() => setConfirming(false)}
        onDelete={() => onDelete(selected.id)}
      >
        This will permanently delete{' '}
        <Box component="bdi" sx={{ color: 'text.primary', fontWeight: 600 }}>{selected?.filename}</Box>
        {' '}and its indexed text from the chat “<bdi>{selected?.session_name}</bdi>”. Earlier answers stay, but their
        links to this PDF will stop working.
      </ConfirmDeleteDialog>
    </Panel>
  );
}
