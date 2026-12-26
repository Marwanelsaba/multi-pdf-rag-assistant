import { parseTime } from './format.js';

export const RANGES = [
  { id: '7d', label: '7 days', columns: 7, days: 1 },
  { id: '30d', label: '30 days', columns: 30, days: 1 },
  { id: '12w', label: '12 weeks', columns: 12, days: 7 },
];

// Adding days through the Date constructor stays correct when the clocks change.
function addDays(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** Split a range that ends today into columns, using the calendar of the reader's time zone. */
export function groupQuestions(questions, range, now = new Date()) {
  const tomorrow = addDays(now, 1);
  const columns = Array.from({ length: range.columns }, (_, index) => ({
    start: addDays(tomorrow, (index - range.columns) * range.days),
    end: addDays(tomorrow, (index - range.columns + 1) * range.days),
    questions: [],
  }));
  for (const question of questions) {
    const asked = parseTime(question.asked_at);
    columns.find(({ start, end }) => asked && asked >= start && asked < end)?.questions.push(question);
  }
  return columns.map((column) => {
    const answered = column.questions.filter((question) => question.answered).length;
    return { ...column, answered, unanswered: column.questions.length - answered };
  });
}

/** Open on the shortest range that has something to show. */
export function defaultRange(questions, now = new Date()) {
  return RANGES.find((range) => groupQuestions(questions, range, now).some((column) => column.questions.length))
    ?? RANGES.at(-1);
}

export function rankCitedDocuments(columns, documents) {
  const counts = new Map();
  for (const id of columns.flatMap((column) => column.questions).flatMap((question) => question.document_ids)) {
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return documents
    .filter((document) => counts.has(document.id))
    .map((document) => ({ ...document, count: counts.get(document.id) }))
    .sort((first, second) => second.count - first.count || first.filename.localeCompare(second.filename));
}

/** Return whole-number axis ticks from zero to at least the highest value. */
export function axisTicks(highest) {
  const target = Math.max(highest, 1) / 4;
  const power = 10 ** Math.floor(Math.log10(Math.max(target, 1)));
  const step = [1, 2, 5, 10].map((factor) => factor * power).find((candidate) => candidate >= target);
  return Array.from({ length: Math.ceil(Math.max(highest, 1) / step) + 1 }, (_, index) => index * step);
}
