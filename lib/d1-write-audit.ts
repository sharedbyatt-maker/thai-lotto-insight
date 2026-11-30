/**
 * Emits write-volume telemetry to Worker logs without writing telemetry back to D1.
 * D1's own result metadata is the source of truth for rows written.
 */
export function logD1WriteAudit(
  operation: string,
  rowsWritten: number,
  details: Record<string, string | number | boolean> = {},
) {
  if (!Number.isFinite(rowsWritten) || rowsWritten <= 0) return;
  console.info("[d1-write-audit]", JSON.stringify({operation,rowsWritten,...details}));
}
