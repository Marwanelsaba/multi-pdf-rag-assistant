import { useCallback, useState } from 'react';
import { uploadPdf } from '../services/api';
import { isPdf } from '../utils/files';

function describeSuccess(indexed, duplicates) {
  const messages = [];
  if (indexed.length === 1) {
    messages.push(`${indexed[0]} was uploaded and indexed successfully.`);
  } else if (indexed.length > 1) {
    messages.push(`${indexed.length} PDFs were uploaded and indexed successfully.`);
  }
  if (duplicates) {
    messages.push(duplicates === 1 ? 'One PDF was already in this session.' : `${duplicates} PDFs were already in this session.`);
  }
  return messages.join(' ');
}

/** Upload PDFs to chats. The layout keeps this state, so progress and errors survive a change of page. */
export default function useUploads() {
  const [uploads, setUploads] = useState({});

  const startUpload = useCallback(async (sessionId, files) => {
    const report = (upload) => setUploads((previous) => ({ ...previous, [sessionId]: upload }));
    const pdfFiles = files.filter(isPdf);
    const indexed = [];
    const problems = [];
    let duplicates = 0;

    for (const [index, file] of pdfFiles.entries()) {
      report({ filename: file.name, position: index + 1, total: pdfFiles.length });

      try {
        const result = await uploadPdf(sessionId, file);
        if (result.duplicate) duplicates += 1;
        else indexed.push(file.name);
      } catch (uploadError) {
        problems.push(`${file.name} — ${uploadError.message || 'The upload failed.'}`);
      }
    }

    const skipped = files.length - pdfFiles.length;
    if (skipped) problems.push(`Skipped ${skipped} non-PDF ${skipped === 1 ? 'file' : 'files'}.`);
    report({ success: describeSuccess(indexed, duplicates), error: problems.join(' ') });
  }, []);

  /** Forget the messages of a finished upload. One that is still running stays visible. */
  const clearUpload = useCallback((sessionId) => {
    setUploads((previous) => (
      previous[sessionId]?.filename ? previous : { ...previous, [sessionId]: undefined }
    ));
  }, []);

  return { uploads, startUpload, clearUpload };
}
