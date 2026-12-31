import { getDay } from './tasks';

/** The first day of the week where the user is, from 0 for Sunday. Not every browser knows, and most places use Monday. */
export const getFirstWeekday = () => {
  type WeekInfo = { firstDay: number };
  const locale = new Intl.Locale(navigator.language) as Intl.Locale & {
    weekInfo?: WeekInfo;
    getWeekInfo?: () => WeekInfo;
  };
  return ((locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay ?? 1) % 7;
};

/** The days that a page of a calendar shows: whole weeks around a month, which is written as "2026-01". */
export const getMonthDays = (month: string, firstWeekday: number): string[] => {
  const [year, number] = month.split('-').map(Number);
  const first = new Date(year, number - 1, 1);
  const before = (first.getDay() - firstWeekday + 7) % 7;
  const length = new Date(year, number, 0).getDate();
  return Array.from({ length: Math.ceil((before + length) / 7) * 7 }, (_, index) => getDay(index - before, first));
};

export const addMonths = (month: string, by: number) => {
  const [year, number] = month.split('-').map(Number);
  return getDay(0, new Date(year, number - 1 + by, 1)).slice(0, 7);
};

export const addDays = (day: string, by: number) => getDay(by, new Date(`${day}T00:00`));
