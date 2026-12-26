import { useRef, useState } from 'react';
import {
  Box,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import { axisTicks } from '../../utils/activity';
import { formatCount } from '../../utils/format';
import { tokens } from '../../theme/theme';
import Panel from './Panel';

const PLOT_HEIGHT = 184;
const SERIES = [
  { key: 'answered', label: 'Answered', color: tokens.chartAccent },
  { key: 'unanswered', label: 'Not found in your PDFs', color: tokens.chartMuted },
];
const LABEL_STEP = { '7d': 1, '30d': 5, '12w': 3 };

const dayFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
const fullDayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

function describePeriod({ start, end }, range) {
  if (range.days === 1) return fullDayFormat.format(start);
  const lastDay = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 1);
  return dayFormat.formatRange(start, lastDay);
}

function Legend() {
  return (
    <Box component="ul" sx={{ m: 0, mb: 2, p: 0, display: 'flex', flexWrap: 'wrap', columnGap: 2.5, rowGap: 0.5, listStyle: 'none' }}>
      {SERIES.map(({ key, label, color }) => (
        <Box component="li" key={key} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box aria-hidden="true" sx={{ width: 10, height: 10, borderRadius: '3px', backgroundColor: color }} />
          <Typography variant="caption">{label}</Typography>
        </Box>
      ))}
    </Box>
  );
}

function Readout({ column, range }) {
  return (
    <Box sx={{ py: 0.25, fontSize: 12.5 }}>
      <Box sx={{ mb: 0.5, color: tokens.textSecondary }}>{describePeriod(column, range)}</Box>
      {SERIES.map(({ key, label, color }) => (
        <Box key={key} sx={{ display: 'flex', alignItems: 'center', gap: 0.75, lineHeight: 1.6 }}>
          <Box sx={{ width: 10, height: 3, borderRadius: 1, backgroundColor: color }} />
          <Box component="span" sx={{ fontWeight: 650 }}>{column[key]}</Box>
          <Box component="span" sx={{ color: tokens.textSecondary }}>{label}</Box>
        </Box>
      ))}
    </Box>
  );
}

function Columns({ columns, range, label }) {
  const cells = useRef([]);
  const [current, setCurrent] = useState(columns.length - 1);
  const ticks = axisTicks(Math.max(...columns.map((column) => column.questions.length)));
  const top = ticks.at(-1);

  const handleKeyDown = (event) => {
    const target = {
      ArrowLeft: current - 1,
      ArrowRight: current + 1,
      Home: 0,
      End: columns.length - 1,
    }[event.key];

    if (target != null) {
      event.preventDefault();
      cells.current[target]?.focus();
    }
  };

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: 1 }}>
      <Box
        aria-hidden="true"
        sx={{
          height: PLOT_HEIGHT,
          display: 'flex',
          flexDirection: 'column-reverse',
          justifyContent: 'space-between',
          textAlign: 'right',
          fontVariantNumeric: 'tabular-nums',
          fontSize: 11.5,
          color: tokens.textSecondary,
          // Each number is centered on its line.
          '& span': { height: 0, lineHeight: 0 },
        }}
      >
        {ticks.map((tick) => <span key={tick}>{tick.toLocaleString()}</span>)}
      </Box>

      <Box sx={{ position: 'relative', height: PLOT_HEIGHT }}>
        {ticks.map((tick) => (
          <Box
            key={tick}
            sx={{
              position: 'absolute',
              insetInline: 0,
              bottom: `${(tick / top) * 100}%`,
              height: '1px',
              backgroundColor: tick ? 'rgba(255,255,255,0.06)' : tokens.borderStrong,
            }}
          />
        ))}

        <Box
          role="group"
          aria-label={`${label}. Use the left and right arrow keys to move through the chart.`}
          onKeyDown={handleKeyDown}
          sx={{ position: 'absolute', inset: 0, display: 'flex' }}
        >
          {columns.map((column, index) => (
            <Tooltip
              key={column.start.getTime()}
              title={<Readout column={column} range={range} />}
              placement="top"
              disableInteractive
            >
              <Box
                ref={(node) => { cells.current[index] = node; }}
                role="img"
                aria-label={`${describePeriod(column, range)}: ${column.answered} answered, ${column.unanswered} not found`}
                tabIndex={index === current ? 0 : -1}
                onFocus={() => setCurrent(index)}
                sx={{
                  flex: 1,
                  minWidth: 0,
                  px: '1px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: '2px',
                  borderRadius: '6px 6px 0 0',
                  outline: 'none',
                  '&:hover, &:focus-visible': { backgroundColor: 'rgba(255,255,255,0.06)' },
                  '&:focus-visible': { boxShadow: `inset 0 0 0 1px ${tokens.accent}` },
                }}
              >
                {[...SERIES].reverse().filter(({ key }) => column[key]).map(({ key, color }, position) => (
                  <Box
                    key={key}
                    sx={{
                      width: '100%',
                      maxWidth: 24,
                      minHeight: '3px',
                      height: `${(column[key] / top) * 100}%`,
                      borderRadius: position ? 0 : '4px 4px 0 0',
                      backgroundColor: color,
                    }}
                  />
                ))}
              </Box>
            </Tooltip>
          ))}
        </Box>
      </Box>

      <Box
        aria-hidden="true"
        sx={{ gridColumn: 2, height: 24, pt: 0.75, display: 'flex', fontSize: 11.5, color: tokens.textSecondary }}
      >
        {columns.map((column, index) => (
          <Box key={column.start.getTime()} sx={{ flex: 1, width: 0, display: 'flex', justifyContent: 'center', whiteSpace: 'nowrap' }}>
            {(columns.length - 1 - index) % LABEL_STEP[range.id] === 0
              && (range.id === '7d' ? weekdayFormat : dayFormat).format(column.start)}
          </Box>
        ))}
      </Box>
    </Box>
  );
}

function PeriodTable({ columns, range, label }) {
  return (
    <TableContainer tabIndex={0} aria-label={label} role="region" sx={{ maxHeight: PLOT_HEIGHT + 24 }}>
      <Table size="small" stickyHeader>
        <TableHead>
          <TableRow>
            <TableCell>{range.days === 1 ? 'Day' : 'Week'}</TableCell>
            {SERIES.map(({ key, label: name }) => <TableCell key={key} align="right">{name}</TableCell>)}
          </TableRow>
        </TableHead>
        <TableBody>
          {[...columns].reverse().map((column) => (
            <TableRow key={column.start.getTime()}>
              <TableCell component="th" scope="row">{describePeriod(column, range)}</TableCell>
              {SERIES.map(({ key }) => (
                <TableCell key={key} align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>{column[key]}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

export default function ActivityChart({ columns, range }) {
  const [asTable, setAsTable] = useState(false);
  const total = columns.reduce((sum, column) => sum + column.questions.length, 0);
  const label = `Questions per ${range.days === 1 ? 'day' : 'week'} in the last ${range.label}`;

  return (
    <Panel
      title={`Questions per ${range.days === 1 ? 'day' : 'week'}`}
      description={total ? `${formatCount(total, 'question')} in the last ${range.label}` : undefined}
      action={total > 0 && (
        <Button size="small" onClick={() => setAsTable(!asTable)} sx={{ flexShrink: 0, minHeight: 32 }}>
          {asTable ? 'Show chart' : 'Show table'}
        </Button>
      )}
    >
      {total === 0 && (
        <Box sx={{ minHeight: PLOT_HEIGHT, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
          <Typography variant="body2">No questions in the last {range.label}.</Typography>
        </Box>
      )}
      {total > 0 && !asTable && (
        <>
          <Legend />
          <Columns key={range.id} columns={columns} range={range} label={label} />
        </>
      )}
      {total > 0 && asTable && <PeriodTable columns={columns} range={range} label={label} />}
    </Panel>
  );
}
