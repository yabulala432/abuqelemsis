export type EthiopianDate = {
  year: number;
  month: number;
  day: number;
};

const ETHIOPIAN_EPOCH = 1723856;

const gregorianToJdn = (year: number, month: number, day: number) => {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
};

export const toEthiopianDateFromGregorian = (
  year: number,
  month: number,
  day: number,
): EthiopianDate => {
  const jdn = gregorianToJdn(year, month, day);
  const daysSinceEpoch = jdn - ETHIOPIAN_EPOCH;
  const r = ((daysSinceEpoch % 1461) + 1461) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  const yearOffset =
    4 * Math.floor(daysSinceEpoch / 1461) +
    Math.floor(r / 365) -
    Math.floor(r / 1460);
  const monthIndex = Math.floor(n / 30) + 1;
  const dayIndex = (n % 30) + 1;

  return {
    year: yearOffset,
    month: monthIndex,
    day: dayIndex,
  };
};

export const formatEthiopianDateFromGregorian = (
  year: number,
  month: number,
  day: number,
) => {
  const et = toEthiopianDateFromGregorian(year, month, day);
  const mm = String(et.month).padStart(2, '0');
  const dd = String(et.day).padStart(2, '0');
  return `${et.year}-${mm}-${dd}`;
};

export const formatEthiopianDateFromIso = (isoDate?: string | null) => {
  if (!isoDate) return '';
  const [year, month, day] = isoDate.split('-').map((part) => Number(part));
  if (!year || !month || !day) return isoDate;
  return formatEthiopianDateFromGregorian(year, month, day);
};
