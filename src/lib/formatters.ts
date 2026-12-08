const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export function formatIDR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const sign = safe < 0 ? '-' : '';
  const formatted = Math.abs(safe)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}Rp${formatted}`;
}

export function formatQty(value: number, unitSymbol?: string): string {
  const safe = Number.isFinite(value) ? value : 0;
  const rounded = Math.round(safe * 100) / 100;
  const formatted = rounded.toLocaleString('id-ID', {
    maximumFractionDigits: 2,
  });
  return unitSymbol ? `${formatted} ${unitSymbol}` : formatted;
}

export function toWIBISOString(date: Date = new Date()): string {
  const wibDate = new Date(date.getTime() + WIB_OFFSET_MS);
  const yyyy = wibDate.getUTCFullYear();
  const mm = String(wibDate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(wibDate.getUTCDate()).padStart(2, '0');
  const hh = String(wibDate.getUTCHours()).padStart(2, '0');
  const mi = String(wibDate.getUTCMinutes()).padStart(2, '0');
  const ss = String(wibDate.getUTCSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}+07:00`;
}

export function getTodayWIBDateInput(date: Date = new Date()): string {
  return toWIBISOString(date).slice(0, 10);
}

export function formatDateWIB(isoString: string | null | undefined, includeTime = false): string {
  if (!isoString) return '-';
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;

  const wib = new Date(parsed.getTime() + WIB_OFFSET_MS);
  const dd = String(wib.getUTCDate()).padStart(2, '0');
  const mm = String(wib.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = wib.getUTCFullYear();

  if (!includeTime) {
    return `${dd}/${mm}/${yyyy}`;
  }
  const hh = String(wib.getUTCHours()).padStart(2, '0');
  const mi = String(wib.getUTCMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${mi} WIB`;
}

export function exportRowsToCSV(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const escapeCell = (cell: string | number): string => {
    const str = String(cell ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\r\n');

  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
