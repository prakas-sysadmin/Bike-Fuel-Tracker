export const fmtNum = (n: number | null | undefined, digits = 2): string => {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });
};

export const fmtMoney = (n: number | null | undefined, currency = '₹'): string => {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return `${currency}${fmtNum(n, 2)}`;
};

export const fmtDate = (iso: string): string => {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
};

export const monthKey = (iso: string): string => iso.slice(0, 7); // yyyy-mm

export const monthLabel = (yyyymm: string): string => {
  const [y, m] = yyyymm.split('-');
  const d = new Date(Number(y), Number(m) - 1, 1);
  return d.toLocaleDateString(undefined, { month: 'short', year: '2-digit' });
};
