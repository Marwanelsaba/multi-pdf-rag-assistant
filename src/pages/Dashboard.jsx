import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Skeleton,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import ForumOutlinedIcon from '@mui/icons-material/ForumOutlined';
import HelpOutlineOutlinedIcon from '@mui/icons-material/HelpOutlineOutlined';
import { useNavigate, useOutletContext } from 'react-router-dom';
import ActivityChart from '../components/dashboard/ActivityChart';
import CitedDocuments from '../components/dashboard/CitedDocuments';
import DocumentsTable from '../components/dashboard/DocumentsTable';
import GettingStarted from '../components/dashboard/GettingStarted';
import ModelAlert from '../components/dashboard/ModelAlert';
import Panel from '../components/dashboard/Panel';
import RecentChats from '../components/dashboard/RecentChats';
import UnansweredQuestions from '../components/dashboard/UnansweredQuestions';
import PdfUploader from '../components/PdfUploader';
import StatCard from '../components/StatCard';
import { createSession, deleteDocument, getDashboard } from '../services/api';
import { defaultRange, groupQuestions, RANGES, rankCitedDocuments } from '../utils/activity';
import { formatCount, formatRecent } from '../utils/format';

const TWO_PANELS = {
  display: 'grid',
  gap: 2,
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 3fr) minmax(0, 2fr)' },
};

function Statistics({ totals, questions, documents }) {
  const chatsWithDocuments = new Set(documents.map((document) => document.session_id)).size;
  // Rounding must not turn "almost all" into 100%.
  const share = totals.answered < totals.questions
    ? Math.min(totals.answered / totals.questions, 0.99)
    : 1;
  const hasQuestions = totals.questions > 0;

  return (
    <Box
      component="section"
      aria-label="Workspace statistics"
      sx={{
        mb: 2,
        display: 'grid',
        gap: 2,
        gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' },
      }}
    >
      <StatCard
        icon={<DescriptionOutlinedIcon />}
        label="Documents"
        value={totals.documents.toLocaleString()}
        detail={`${formatCount(totals.pages, 'page')} · ${formatCount(totals.passages, 'chunk')}`}
      />
      <StatCard
        icon={<ForumOutlinedIcon />}
        label="Chats"
        value={totals.chats.toLocaleString()}
        detail={`${chatsWithDocuments.toLocaleString()} with documents`}
      />
      <StatCard
        icon={<HelpOutlineOutlinedIcon />}
        label="Questions"
        value={totals.questions.toLocaleString()}
        detail={questions.length ? `Last asked: ${formatRecent(questions.at(-1).asked_at)}` : 'None recently'}
      />
      <StatCard
        icon={<CheckCircleOutlinedIcon />}
        label="Answered from your PDFs"
        value={hasQuestions ? share.toLocaleString(undefined, { style: 'percent' }) : '–'}
        share={hasQuestions ? share : null}
        detail={hasQuestions
          ? `${totals.answered.toLocaleString()} of ${formatCount(totals.questions, 'question')}`
          : 'No questions yet'}
      />
    </Box>
  );
}

function Activity({ questions, documents }) {
  const [rangeId, setRangeId] = useState(() => defaultRange(questions).id);
  const range = RANGES.find(({ id }) => id === rangeId);
  const columns = groupQuestions(questions, range);

  return (
    <Box component="section" aria-label="Activity" sx={{ my: 4 }}>
      <Box sx={{ mb: 2, display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 2, rowGap: 1 }}>
        <Typography variant="h6" component="h2">Activity</Typography>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={rangeId}
          onChange={(_event, id) => id && setRangeId(id)}
          aria-label="Time range"
        >
          {RANGES.map(({ id, label }) => (
            <ToggleButton key={id} value={id} sx={{ px: 1.5, py: 0.5, textTransform: 'none' }}>{label}</ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Box>

      <Box sx={TWO_PANELS}>
        <ActivityChart columns={columns} range={range} />
        <CitedDocuments documents={rankCitedDocuments(columns, documents)} />
      </Box>
    </Box>
  );
}

function LoadingPlaceholder() {
  return (
    <Box role="status" aria-label="Loading dashboard" sx={{ display: 'grid', gap: 2 }}>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' } }}>
        {['documents', 'chats', 'questions', 'answered'].map((key) => <Skeleton key={key} variant="rounded" height={124} />)}
      </Box>
      <Box sx={TWO_PANELS}>
        <Skeleton variant="rounded" height={300} />
        <Skeleton variant="rounded" height={300} />
      </Box>
    </Box>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { model, startUpload } = useOutletContext();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const request = useRef(0);
  const isOpen = useRef(true);

  const load = useCallback(async () => {
    const current = ++request.current;

    try {
      const dashboard = await getDashboard();
      if (current === request.current) {
        setData(dashboard);
        setError('');
      }
    } catch (requestError) {
      if (current === request.current) {
        setError(requestError.message || 'Unable to load dashboard data. Please try again.');
      }
    }
  }, []);

  useEffect(() => {
    isOpen.current = true;
    load();
    window.addEventListener('workspace-changed', load);

    return () => {
      isOpen.current = false;
      window.removeEventListener('workspace-changed', load);
    };
  }, [load]);

  const handleDelete = async (documentId) => {
    await deleteDocument(documentId);
    await load();
  };

  const handleFiles = async (files) => {
    const session = await createSession('New chat');
    startUpload(session.id, files);
    // The chat shows the progress, and a question can be written in the meantime.
    if (isOpen.current) navigate(`/chat/${session.id}`);
  };

  const uploader = <PdfUploader onFiles={handleFiles} fillHeight />;
  const isNew = data && !data.totals.documents && !data.totals.questions;

  return (
    <Box sx={{ maxWidth: 1360, mx: 'auto', px: { xs: 2, sm: 4, lg: 5 }, py: { xs: 3, md: 4.5 } }}>
      <Box component="header" sx={{ mb: 3 }}>
        <Typography variant="overline" color="primary">Workspace</Typography>
        <Typography variant="h4" component="h1" sx={{ mt: 0.5 }}>
          {isNew ? 'Ask your documents anything' : 'Dashboard'}
        </Typography>
        <Typography color="textSecondary" sx={{ mt: 1, maxWidth: 600, lineHeight: 1.7 }}>
          {isNew
            ? 'Get answers from your own PDFs, with a link to the page behind each one.'
            : 'Your chats and PDFs, and how well they answer your questions.'}
        </Typography>
      </Box>

      <ModelAlert model={model} />

      {error && (
        <Alert
          severity="error"
          action={<Button color="inherit" size="small" onClick={load} sx={{ whiteSpace: 'nowrap' }}>Try again</Button>}
          sx={{ mb: 3 }}
        >
          {error}
        </Alert>
      )}

      {!data && !error && <LoadingPlaceholder />}

      {isNew && <GettingStarted>{uploader}</GettingStarted>}

      {data && !isNew && (
        <>
          <Statistics totals={data.totals} questions={data.questions} documents={data.documents} />

          <Box sx={TWO_PANELS}>
            <RecentChats chats={data.recent_chats} />
            <Panel
              title="Start a new chat"
              description="Add PDFs and ask about them right away."
              sx={{ display: 'flex', flexDirection: 'column' }}
            >
              {uploader}
            </Panel>
          </Box>

          <Activity questions={data.questions} documents={data.documents} />

          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'minmax(0, 1fr)' }}>
            {data.unanswered.length > 0 && <UnansweredQuestions questions={data.unanswered} />}
            <DocumentsTable documents={data.documents} onDelete={handleDelete} />
          </Box>
        </>
      )}
    </Box>
  );
}
