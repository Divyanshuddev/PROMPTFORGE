// In-memory handoff store for passing an uploaded File from Dashboard to /analyze or /transform
// without persisting raw images to disk or localStorage.

let pendingAnalyzeFile: File | null = null;
let pendingTransformRefFile: File | null = null;
let pendingTransformSubjectFile: File | null = null;

export function setPendingAnalyzeFile(file: File | null) {
  pendingAnalyzeFile = file;
}

export function consumePendingAnalyzeFile(): File | null {
  const f = pendingAnalyzeFile;
  pendingAnalyzeFile = null;
  return f;
}

export function setPendingTransformFiles(opts: { reference?: File | null; subject?: File | null }) {
  if (opts.reference !== undefined) pendingTransformRefFile = opts.reference;
  if (opts.subject !== undefined) pendingTransformSubjectFile = opts.subject;
}

export function consumePendingTransformFiles(): {
  reference: File | null;
  subject: File | null;
} {
  const out = { reference: pendingTransformRefFile, subject: pendingTransformSubjectFile };
  pendingTransformRefFile = null;
  pendingTransformSubjectFile = null;
  return out;
}
