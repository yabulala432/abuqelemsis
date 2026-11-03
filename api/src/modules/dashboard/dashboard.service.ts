import ExcelJS from "exceljs";
import { Op } from "sequelize";
import { Book } from "../book/book.model";
import { Content } from "../content/content.model";
import { Section } from "../section/section.model";
import { User } from "../user/user.model";
import { Borrower } from "../lending/borrower.model";
import { BookLoan } from "../lending/book-loan.model";
import { BookIncident } from "../lending/book-incident.model";
import { LibrarianAttendanceLog } from "../librarian-journal/attendance-log.model";
import { LibrarianAttendanceTemplate } from "../librarian-journal/attendance-template.model";
import { LibrarianAttendanceSlot } from "../librarian-journal/attendance-slot.model";

type DateRange = {
  from: string;
  to: string;
};

type TimeManagementAnalytics = {
  range: DateRange;
  grace_minutes: number;
  summary: {
    scheduled_slots: number;
    scheduled_minutes: number;
    logged_slots: number;
    logged_minutes: number;
    unlogged_slots: number;
    unlogged_minutes: number;
    slots_with_recorded_start: number;
    slots_with_recorded_end: number;
    on_time_start_slots: number;
    late_start_slots: number;
    start_punctuality_rate: number;
    confirmed_unserved_minutes: number;
    estimated_unserved_minutes_if_unlogged_closed: number;
    late_start_minutes: {
      average: number;
      p50: number;
      p90: number;
    };
    early_close_minutes: {
      average: number;
      p50: number;
      p90: number;
    };
    data_completeness: {
      start_time_record_rate: number;
      end_time_record_rate: number;
      slot_log_coverage_rate: number;
    };
  };
  by_day: Array<{
    date: string;
    scheduled_slots: number;
    scheduled_minutes: number;
    logged_slots: number;
    unlogged_slots: number;
    confirmed_unserved_minutes: number;
    estimated_unserved_minutes_if_unlogged_closed: number;
    slot_log_coverage_rate: number;
    start_punctuality_rate: number;
  }>;
  distributions: {
    late_start_minutes_buckets: Array<{ label: string; count: number }>;
  };
  data_quality: {
    template_id: string | null;
    template_name: string | null;
    slots_in_template: number;
    note: string;
  };
};

type DashboardAnalytics = {
  range: DateRange;
  summary: {
    total_loans: number;
    active_loans: number;
    returned_loans: number;
    overdue_loans: number;
    total_borrowers: number;
    authorized_borrowers: number;
    active_borrowers: number;
    new_borrowers_in_range: number;
    total_incidents: number;
    unresolved_incidents: number;
  };
  loans_trend: Array<{
    period: string;
    loans: number;
    returns: number;
  }>;
  top_borrowers: Array<{
    borrower_id: string;
    borrower_name: string;
    loans: number;
  }>;
  incidents_by_type: Array<{
    incident_type: string;
    count: number;
  }>;
  time_management: TimeManagementAnalytics;
};

const dayMs = 24 * 60 * 60 * 1000;
const minuteMs = 60 * 1000;

const toDateOnly = (value: Date) => value.toISOString().slice(0, 10);
const toMonthOnly = (value: Date) => {
  const year = value.getUTCFullYear();
  const month = String(value.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
};

const parseDate = (value?: string) => {
  if (!value) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
};

const parseHHMM = (value: string) => {
  const match = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(value);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null;
  if (hour < 0 || hour > 23) return null;
  if (minute < 0 || minute > 59) return null;
  return hour * 60 + minute;
};

const minutesBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / minuteMs);

const slotDurationMinutes = (startTime: string, endTime: string) => {
  const start = parseHHMM(startTime);
  const end = parseHHMM(endTime);
  if (start == null || end == null) return 0;
  const raw = end - start;
  return raw >= 0 ? raw : raw + 24 * 60;
};

const percentile = (values: number[], p: number) => {
  if (!values.length) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * p)));
  return sorted[idx];
};

const toMonthKey = (value?: string | Date | null) => {
  if (!value) return null;
  if (typeof value === "string") {
    if (/^\d{4}-\d{2}/.test(value)) {
      return value.slice(0, 7);
    }
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : toMonthOnly(parsed);
  }

  return Number.isNaN(value.getTime()) ? null : toMonthOnly(value);
};

const resolveDateRange = (from?: string, to?: string): DateRange => {
  const today = new Date();
  const todayUtc = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const toDate = parseDate(to) || todayUtc;
  const fromDate = parseDate(from) || new Date(toDate.getTime() - 29 * dayMs);

  if (fromDate.getTime() > toDate.getTime()) {
    return {
      from: toDateOnly(toDate),
      to: toDateOnly(fromDate),
    };
  }

  return {
    from: toDateOnly(fromDate),
    to: toDateOnly(toDate),
  };
};

const buildMonthlyPeriods = (range: DateRange) => {
  const start = parseDate(range.from)!;
  const end = parseDate(range.to)!;
  const periods: string[] = [];
  const startMonth = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
  const endMonth = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1));

  for (let cursor = startMonth; cursor.getTime() <= endMonth.getTime(); ) {
    periods.push(toMonthOnly(cursor));
    cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1));
  }

  return periods;
};

const clampRate = (value: number) => {
  if (!Number.isFinite(value)) return 0;
  if (value < 0) return 0;
  if (value > 100) return 100;
  return Number(value.toFixed(1));
};

const iterateIsoDates = (range: DateRange) => {
  const start = parseDate(range.from);
  const end = parseDate(range.to);
  if (!start || !end) return [];
  const dates: string[] = [];
  for (let cursor = start; cursor.getTime() <= end.getTime(); cursor = new Date(cursor.getTime() + dayMs)) {
    dates.push(toDateOnly(cursor));
  }
  return dates;
};

const buildLateBuckets = (values: number[]) => {
  const buckets = [
    { label: "0-5", min: 0, max: 5, count: 0 },
    { label: "6-15", min: 6, max: 15, count: 0 },
    { label: "16-30", min: 16, max: 30, count: 0 },
    { label: "31-60", min: 31, max: 60, count: 0 },
    { label: "60+", min: 61, max: Number.POSITIVE_INFINITY, count: 0 },
  ];

  values.forEach((value) => {
    const bucket = buckets.find((b) => value >= b.min && value <= b.max);
    if (bucket) bucket.count += 1;
  });

  return buckets.map(({ label, count }) => ({ label, count }));
};

const toDateInstance = (value: Date | string | null | undefined) => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
};

const attendanceServedMinutesForSlot = (log: any, date: string, slot: any) => {
  const startValue = log?.opening_time ?? log?.arrival_time;
  const endValue = log?.leave_time;
  const start = toDateInstance(startValue);
  const end = toDateInstance(endValue);
  if (!start || !end || end.getTime() <= start.getTime()) return 0;

  const scheduledDuration = slotDurationMinutes(slot?.start_time, slot?.end_time);
  if (!scheduledDuration) return 0;

  const scheduledStart = new Date(`${date}T${slot.start_time}:00.000Z`);
  const scheduledEnd = new Date(scheduledStart.getTime() + scheduledDuration * minuteMs);

  const overlapStart = new Date(Math.max(start.getTime(), scheduledStart.getTime()));
  const overlapEnd = new Date(Math.min(end.getTime(), scheduledEnd.getTime()));
  if (overlapEnd.getTime() <= overlapStart.getTime()) return 0;

  return Math.round((overlapEnd.getTime() - overlapStart.getTime()) / minuteMs);
};

const fitColumns = (worksheet: ExcelJS.Worksheet) => {
  worksheet.columns?.forEach((column) => {
    let maxLength = 10;
    column.eachCell?.({ includeEmpty: true }, (cell) => {
      const value = cell.value == null ? "" : String(cell.value);
      if (value.length > maxLength) maxLength = value.length;
    });
    column.width = Math.min(48, maxLength + 2);
  });
};

export class DashboardService {
  async getStats() {
    const [
      totalBooks,
      totalSections,
      totalContents,
      totalCopiesRaw,
      totalAdmins,
      totalBorrowers,
      activeLoans,
      incidents,
    ] = await Promise.all([
      Book.count(),
      Section.count(),
      Content.count(),
      Book.sum("total_copies"),
      User.count(),
      Borrower.count(),
      BookLoan.count({ where: { status: "BORROWED", returned_at: null } }),
      BookIncident.count(),
    ]);

    return {
      totalBooks,
      totalSections,
      totalContents,
      totalCopies: totalCopiesRaw ? Number(totalCopiesRaw) : 0,
      totalAdmins,
      totalBorrowers,
      activeLoans,
      totalIncidents: incidents,
    };
  }

  async getAnalytics(filters: { from?: string; to?: string }): Promise<DashboardAnalytics> {
    const range = resolveDateRange(filters.from, filters.to);
    const periods = buildMonthlyPeriods(range);
    const nowIsoDate = toDateOnly(new Date());
    const graceMinutes = 5;

    const [
      totalBorrowers,
      authorizedBorrowers,
      activeBorrowers,
      newBorrowersInRange,
      loansIssued,
      loansActive,
      loansReturned,
      loansOverdue,
      returnsInRange,
      topBorrowersRaw,
      incidentsInRange,
      unresolvedIncidents,
      attendanceLogs,
      activeAttendanceTemplates,
    ] = await Promise.all([
      Borrower.count(),
      Borrower.count({ where: { is_authorized: true } }),
      Borrower.count({ where: { is_active: true } }),
      Borrower.count({
        where: {
          ...( {
            created_at: {
              [Op.between]: [
                `${range.from}T00:00:00.000Z`,
                `${range.to}T23:59:59.999Z`,
              ],
            },
          } as any),
        },
      }) as Promise<number>,
      BookLoan.findAll({
        where: { issue_date: { [Op.between]: [range.from, range.to] } },
        attributes: ["id", "issue_date", "borrower_id", "issued_by_user_id"],
      }),
      BookLoan.count({ where: { status: "BORROWED", returned_at: null } }),
      BookLoan.count({ where: { status: "RETURNED" } }),
      BookLoan.count({
        where: {
          status: "BORROWED",
          returned_at: null,
          due_date: {
            [Op.lt]: nowIsoDate,
          },
        },
      }),
      BookLoan.findAll({
        where: {
          returned_at: {
            [Op.ne]: null,
            [Op.between]: [new Date(`${range.from}T00:00:00.000Z`), new Date(`${range.to}T23:59:59.999Z`)],
          },
        },
        attributes: ["id", "returned_at", "returned_by_user_id"],
      }),
      BookLoan.findAll({
        where: { issue_date: { [Op.between]: [range.from, range.to] } },
        attributes: ["borrower_id"],
        include: [
          {
            association: "borrower",
            attributes: ["id", "full_name"],
          },
        ],
      }),
      BookIncident.findAll({
        where: { incident_date: { [Op.between]: [range.from, range.to] } },
        attributes: ["incident_type"],
      }),
      BookIncident.count({ where: { resolved: false } }),
      LibrarianAttendanceLog.findAll({
        where: { service_date: { [Op.between]: [range.from, range.to] } },
        attributes: ["id", "template_id", "slot_id", "user_id", "service_date", "arrival_time", "opening_time", "leave_time"],
        include: [
          {
            association: "slot",
            attributes: ["id", "day_of_week", "start_time", "end_time"],
          },
        ],
      }),
      LibrarianAttendanceTemplate.findAll({
        where: { is_active: true },
        attributes: ["id", "name", "is_active"],
        include: [
          {
            association: "slots",
            attributes: ["id", "day_of_week", "start_time", "end_time", "sort_order"],
          },
        ],
      }),
    ]);

    const loansTrendMap = new Map<string, { period: string; loans: number; returns: number }>();
    periods.forEach((period) => {
      loansTrendMap.set(period, { period, loans: 0, returns: 0 });
    });

    loansIssued.forEach((loan) => {
      const period = toMonthKey(loan.issue_date);
      if (!period) return;
      const row = loansTrendMap.get(period);
      if (row) row.loans += 1;
    });

    returnsInRange.forEach((loan) => {
      const returnedAt = toMonthKey(loan.returned_at);
      if (!returnedAt) return;
      const row = loansTrendMap.get(returnedAt);
      if (row) row.returns += 1;
    });

    const topBorrowersMap = new Map<string, { borrower_id: string; borrower_name: string; loans: number }>();
    topBorrowersRaw.forEach((loan: any) => {
      const borrowerId = loan.borrower_id;
      if (!borrowerId) return;
      const existing = topBorrowersMap.get(borrowerId);
      if (existing) {
        existing.loans += 1;
        return;
      }

      topBorrowersMap.set(borrowerId, {
        borrower_id: borrowerId,
        borrower_name: loan.borrower?.full_name || "Unknown",
        loans: 1,
      });
    });

    const incidentsByTypeMap = new Map<string, number>();
    incidentsInRange.forEach((incident) => {
      const key = incident.incident_type;
      incidentsByTypeMap.set(key, (incidentsByTypeMap.get(key) || 0) + 1);
    });

    const templates = Array.isArray(activeAttendanceTemplates) ? activeAttendanceTemplates : [];
    const templateCounts = new Map<string, number>();
    attendanceLogs.forEach((log: any) => {
      const templateId = log.template_id as string | undefined;
      if (!templateId) return;
      templateCounts.set(templateId, (templateCounts.get(templateId) || 0) + 1);
    });

    const preferredTemplateId = Array.from(templateCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
    const preferredTemplate = (preferredTemplateId
      ? templates.find((t: any) => t.id === preferredTemplateId)
      : templates[0]) as (LibrarianAttendanceTemplate & { slots?: LibrarianAttendanceSlot[] }) | undefined;

    const templateSlots = Array.isArray((preferredTemplate as any)?.slots) ? (preferredTemplate as any).slots : [];
    const slotsByDow = new Map<number, LibrarianAttendanceSlot[]>();
    templateSlots.forEach((slot: any) => {
      const dow = Number(slot.day_of_week);
      if (!Number.isFinite(dow)) return;
      const list = slotsByDow.get(dow) || [];
      list.push(slot);
      slotsByDow.set(dow, list);
    });
    slotsByDow.forEach((list, dow) => {
      list.sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
      slotsByDow.set(dow, list);
    });

    const groupedLogs = new Map<string, any[]>();
    const logsByDate = new Map<string, any[]>();
    attendanceLogs.forEach((log: any) => {
      if (!log.service_date || !log.slot_id) return;
      const key = `${log.service_date}|${log.slot_id}`;
      const list = groupedLogs.get(key) || [];
      list.push(log);
      groupedLogs.set(key, list);

      const dateLogs = logsByDate.get(log.service_date) || [];
      dateLogs.push(log);
      logsByDate.set(log.service_date, dateLogs);
    });

    let scheduledSlotsTotal = 0;
    let scheduledMinutesTotal = 0;
    let loggedSlotsTotal = 0;
    let loggedMinutesTotal = 0;
    let unloggedSlotsTotal = 0;
    let unloggedMinutesTotal = 0;
    let slotsWithRecordedStart = 0;
    let slotsWithRecordedEnd = 0;
    let onTimeStartSlots = 0;
    let lateStartSlots = 0;
    let confirmedUnservedMinutesTotal = 0;

    const lateStartValues: number[] = [];
    const earlyCloseValues: number[] = [];
    const byDay: TimeManagementAnalytics["by_day"] = [];

    const dateKeys = iterateIsoDates(range);
    const hasTemplateSchedule = templateSlots.length > 0;

    dateKeys.forEach((date) => {
      const dow = new Date(`${date}T00:00:00.000Z`).getUTCDay();
      const expectedSlots = slotsByDow.get(dow) || [];

      const dayRow = {
        date,
        scheduled_slots: 0,
        scheduled_minutes: 0,
        logged_slots: 0,
        unlogged_slots: 0,
        confirmed_unserved_minutes: 0,
        estimated_unserved_minutes_if_unlogged_closed: 0,
        slot_log_coverage_rate: 0,
        start_punctuality_rate: 0,
      };

      expectedSlots.forEach((slot: any) => {
        const duration = slotDurationMinutes(slot.start_time, slot.end_time);
        if (duration <= 0) return;
        dayRow.scheduled_slots += 1;
        dayRow.scheduled_minutes += duration;
        scheduledSlotsTotal += 1;
        scheduledMinutesTotal += duration;

        const key = `${date}|${slot.id}`;
        const logs = groupedLogs.get(key) || [];
        const dateLogs = logsByDate.get(date) || [];
        const slotHasAttendance = logs.length > 0 || dateLogs.length > 0;

        if (!slotHasAttendance) {
          dayRow.unlogged_slots += 1;
          unloggedSlotsTotal += 1;
          dayRow.estimated_unserved_minutes_if_unlogged_closed += duration;
          unloggedMinutesTotal += duration;
          return;
        }

        dayRow.logged_slots += 1;
        loggedSlotsTotal += 1;
        loggedMinutesTotal += duration;

        const scheduledStart = new Date(`${date}T${slot.start_time}:00.000Z`);
        const scheduledEnd = new Date(scheduledStart.getTime() + duration * minuteMs);

        const relevantLogs = logs.length ? logs : dateLogs;
        const startCandidates = relevantLogs
          .map((log: any) => log.opening_time || log.arrival_time)
          .filter(Boolean)
          .map((value: any) => new Date(value))
          .filter((value: Date) => Number.isFinite(value.getTime()));
        const endCandidates = relevantLogs
          .map((log: any) => log.leave_time)
          .filter(Boolean)
          .map((value: any) => new Date(value))
          .filter((value: Date) => Number.isFinite(value.getTime()));

        const earliestStart = startCandidates.length
          ? new Date(Math.min(...startCandidates.map((d) => d.getTime())))
          : null;
        const latestEnd = endCandidates.length
          ? new Date(Math.max(...endCandidates.map((d) => d.getTime())))
          : null;

        let lateStartMinutes: number | null = null;
        if (earliestStart) {
          slotsWithRecordedStart += 1;
          const delta = minutesBetween(scheduledStart, earliestStart);
          lateStartMinutes = Math.max(0, Math.min(duration, delta));
          if (lateStartMinutes <= graceMinutes) onTimeStartSlots += 1;
          if (lateStartMinutes > graceMinutes) {
            lateStartSlots += 1;
            lateStartValues.push(lateStartMinutes);
          }
        }

        let earlyCloseMinutes: number | null = null;
        if (latestEnd) {
          slotsWithRecordedEnd += 1;
          const delta = minutesBetween(latestEnd, scheduledEnd);
          earlyCloseMinutes = Math.max(0, Math.min(duration, delta));
          if (earlyCloseMinutes > 0) earlyCloseValues.push(earlyCloseMinutes);
        }

        const actualServedMinutes = relevantLogs.reduce((total: number, log: any) => {
          const overlap = attendanceServedMinutesForSlot(log, date, slot);
          return total + overlap;
        }, 0);
        const servedWithinSchedule = Math.min(duration, actualServedMinutes);
        const confirmedUnserved = Math.max(0, duration - servedWithinSchedule);

        if (lateStartMinutes != null && earlyCloseMinutes != null && lateStartMinutes + earlyCloseMinutes > duration) {
          earlyCloseMinutes = Math.max(0, duration - lateStartMinutes);
        }

        confirmedUnservedMinutesTotal += confirmedUnserved;
        dayRow.confirmed_unserved_minutes += confirmedUnserved;
        dayRow.estimated_unserved_minutes_if_unlogged_closed += confirmedUnserved;
      });

      if (dayRow.scheduled_slots) {
        const coverage = dayRow.logged_slots / dayRow.scheduled_slots;
        dayRow.slot_log_coverage_rate = clampRate(coverage * 100);
      }

      // Start punctuality is only computed for slots with at least one recorded start time.
      const startSlotsInDay = expectedSlots
        .map((slot: any) => {
          const logs = groupedLogs.get(`${date}|${slot.id}`) || [];
          if (!logs.length) return null;
          const startCandidates = logs.map((log: any) => log.opening_time || log.arrival_time).filter(Boolean);
          return startCandidates.length ? slot.id : null;
        })
        .filter(Boolean).length;
      if (startSlotsInDay) {
        // This is an approximation: we compute a per-day punctuality rate using the same grace rule.
        // The overall rate is the source of truth in the summary.
        let onTime = 0;
        let total = 0;
        expectedSlots.forEach((slot: any) => {
          const duration = slotDurationMinutes(slot.start_time, slot.end_time);
          if (duration <= 0) return;
          const logs = groupedLogs.get(`${date}|${slot.id}`) || [];
          if (!logs.length) return;
          const scheduledStart = new Date(`${date}T${slot.start_time}:00.000Z`);
          const candidates = logs
            .map((log: any) => log.opening_time || log.arrival_time)
            .filter(Boolean)
            .map((value: any) => new Date(value))
            .filter((value: Date) => Number.isFinite(value.getTime()));
          if (!candidates.length) return;
          total += 1;
          const earliestStart = new Date(Math.min(...candidates.map((d) => d.getTime())));
          const delta = Math.max(0, Math.min(duration, minutesBetween(scheduledStart, earliestStart)));
          if (delta <= graceMinutes) onTime += 1;
        });
        dayRow.start_punctuality_rate = total ? clampRate((onTime / total) * 100) : 0;
      }

      byDay.push(dayRow);
    });

    // Fallback: if there's no active template schedule, compute coverage using distinct logged slots in range.
    if (!hasTemplateSchedule) {
      const distinctKeys = Array.from(groupedLogs.keys());
      const distinctSlots = new Map<string, { date: string; slot_id: string; minutes: number }>();
      distinctKeys.forEach((key) => {
        const [service_date, slot_id] = key.split("|");
        const logs = groupedLogs.get(key) || [];
        const slot = logs[0]?.slot;
        if (!service_date || !slot || !slot.start_time || !slot.end_time) return;
        distinctSlots.set(key, {
          date: service_date,
          slot_id,
          minutes: slotDurationMinutes(slot.start_time, slot.end_time),
        });
      });
      loggedSlotsTotal = distinctSlots.size;
      loggedMinutesTotal = Array.from(distinctSlots.values()).reduce((sum, row) => sum + (row.minutes || 0), 0);
    }

    const lateStartAvg = lateStartValues.length
      ? Number((lateStartValues.reduce((a, b) => a + b, 0) / lateStartValues.length).toFixed(1))
      : 0;
    const earlyCloseAvg = earlyCloseValues.length
      ? Number((earlyCloseValues.reduce((a, b) => a + b, 0) / earlyCloseValues.length).toFixed(1))
      : 0;

    const actualUnservedMinutesTotal = byDay.reduce(
      (sum, row) => sum + Math.max(0, Number(row.estimated_unserved_minutes_if_unlogged_closed || 0)),
      0,
    );

    const startPunctualityRate = slotsWithRecordedStart
      ? clampRate((onTimeStartSlots / slotsWithRecordedStart) * 100)
      : 0;

    const slotLogCoverageRate = scheduledSlotsTotal
      ? clampRate((loggedSlotsTotal / scheduledSlotsTotal) * 100)
      : 0;

    const startTimeRecordRate = loggedSlotsTotal
      ? clampRate((slotsWithRecordedStart / loggedSlotsTotal) * 100)
      : 0;
    const endTimeRecordRate = loggedSlotsTotal
      ? clampRate((slotsWithRecordedEnd / loggedSlotsTotal) * 100)
      : 0;

    confirmedUnservedMinutesTotal = actualUnservedMinutesTotal;

    const timeManagement: TimeManagementAnalytics = {
      range,
      grace_minutes: graceMinutes,
      summary: {
        scheduled_slots: scheduledSlotsTotal,
        scheduled_minutes: scheduledMinutesTotal,
        logged_slots: loggedSlotsTotal,
        logged_minutes: loggedMinutesTotal,
        unlogged_slots: unloggedSlotsTotal,
        unlogged_minutes: unloggedMinutesTotal,
        slots_with_recorded_start: slotsWithRecordedStart,
        slots_with_recorded_end: slotsWithRecordedEnd,
        on_time_start_slots: onTimeStartSlots,
        late_start_slots: lateStartSlots,
        start_punctuality_rate: startPunctualityRate,
        confirmed_unserved_minutes: confirmedUnservedMinutesTotal,
        estimated_unserved_minutes_if_unlogged_closed: actualUnservedMinutesTotal,
        late_start_minutes: {
          average: lateStartAvg,
          p50: percentile(lateStartValues, 0.5),
          p90: percentile(lateStartValues, 0.9),
        },
        early_close_minutes: {
          average: earlyCloseAvg,
          p50: percentile(earlyCloseValues, 0.5),
          p90: percentile(earlyCloseValues, 0.9),
        },
        data_completeness: {
          start_time_record_rate: startTimeRecordRate,
          end_time_record_rate: endTimeRecordRate,
          slot_log_coverage_rate: slotLogCoverageRate,
        },
      },
      by_day: byDay,
      distributions: {
        late_start_minutes_buckets: buildLateBuckets(lateStartValues),
      },
      data_quality: {
        template_id: preferredTemplate?.id || null,
        template_name: (preferredTemplate as any)?.name || null,
        slots_in_template: templateSlots.length,
        note: hasTemplateSchedule
          ? "Totals are computed per scheduled serving slot (not per librarian). Unlogged slots are treated as potentially unserved in the estimated metric."
          : "No active attendance template was found; coverage is computed from recorded logs only and scheduled totals are unavailable.",
      },
    };

    return {
      range,
      summary: {
        total_loans: loansIssued.length,
        active_loans: loansActive,
        returned_loans: loansReturned,
        overdue_loans: loansOverdue,
        total_borrowers: totalBorrowers,
        authorized_borrowers: authorizedBorrowers,
        active_borrowers: activeBorrowers,
        new_borrowers_in_range: Number(newBorrowersInRange),
        total_incidents: incidentsInRange.length,
        unresolved_incidents: unresolvedIncidents,
      },
      loans_trend: Array.from(loansTrendMap.values()),
      top_borrowers: Array.from(topBorrowersMap.values())
        .sort((a, b) => b.loans - a.loans)
        .slice(0, 12),
      incidents_by_type: Array.from(incidentsByTypeMap.entries()).map(([incident_type, count]) => ({
        incident_type,
        count,
      })),
      time_management: timeManagement,
    };
  }

  async exportAnalyticsWorkbook(filters: { from?: string; to?: string }) {
    const analytics = await this.getAnalytics(filters);
    const workbook = new ExcelJS.Workbook();

    const summarySheet = workbook.addWorksheet("Summary");
    summarySheet.columns = [
      { header: "Metric", key: "metric" },
      { header: "Value", key: "value" },
    ];

    Object.entries(analytics.summary).forEach(([metric, value]) => {
      summarySheet.addRow({ metric, value });
    });

    const trendSheet = workbook.addWorksheet("Loans Trend");
    trendSheet.columns = [
      { header: "Period", key: "period" },
      { header: "Loans", key: "loans" },
      { header: "Returns", key: "returns" },
    ];
    analytics.loans_trend.forEach((row) => trendSheet.addRow(row));

    const borrowersSheet = workbook.addWorksheet("Top Borrowers");
    borrowersSheet.columns = [
      { header: "Borrower Name", key: "borrower_name" },
      { header: "Loans", key: "loans" },
    ];
    analytics.top_borrowers.forEach((row) => {
      borrowersSheet.addRow({ borrower_name: row.borrower_name, loans: row.loans });
    });

    const incidentsSheet = workbook.addWorksheet("Incidents By Type");
    incidentsSheet.columns = [
      { header: "Incident Type", key: "incident_type" },
      { header: "Count", key: "count" },
    ];
    analytics.incidents_by_type.forEach((row) => incidentsSheet.addRow(row));

    const timeSheet = workbook.addWorksheet("Time Management");
    timeSheet.columns = [
      { header: "Metric", key: "metric" },
      { header: "Value", key: "value" },
    ];
    const tm = analytics.time_management;
    timeSheet.addRow({ metric: "Grace Minutes", value: tm.grace_minutes });
    timeSheet.addRow({ metric: "Scheduled Slots", value: tm.summary.scheduled_slots });
    timeSheet.addRow({ metric: "Scheduled Minutes", value: tm.summary.scheduled_minutes });
    timeSheet.addRow({ metric: "Logged Slots", value: tm.summary.logged_slots });
    timeSheet.addRow({ metric: "Slot Log Coverage Rate (%)", value: tm.summary.data_completeness.slot_log_coverage_rate });
    timeSheet.addRow({ metric: "Start Time Record Rate (%)", value: tm.summary.data_completeness.start_time_record_rate });
    timeSheet.addRow({ metric: "End Time Record Rate (%)", value: tm.summary.data_completeness.end_time_record_rate });
    timeSheet.addRow({ metric: "Start Punctuality Rate (%)", value: tm.summary.start_punctuality_rate });
    timeSheet.addRow({ metric: "Confirmed Unserved Minutes", value: tm.summary.confirmed_unserved_minutes });
    timeSheet.addRow({
      metric: "Estimated Unserved Minutes (Assuming Unlogged Slots Closed)",
      value: tm.summary.estimated_unserved_minutes_if_unlogged_closed,
    });
    timeSheet.addRow({ metric: "Avg Late Start Minutes", value: tm.summary.late_start_minutes.average });
    timeSheet.addRow({ metric: "P50 Late Start Minutes", value: tm.summary.late_start_minutes.p50 });
    timeSheet.addRow({ metric: "P90 Late Start Minutes", value: tm.summary.late_start_minutes.p90 });
    timeSheet.addRow({ metric: "Avg Early Close Minutes", value: tm.summary.early_close_minutes.average });
    timeSheet.addRow({ metric: "P50 Early Close Minutes", value: tm.summary.early_close_minutes.p50 });
    timeSheet.addRow({ metric: "P90 Early Close Minutes", value: tm.summary.early_close_minutes.p90 });
    timeSheet.addRow({ metric: "Schedule Template ID", value: tm.data_quality.template_id || "" });
    timeSheet.addRow({ metric: "Schedule Template Name", value: tm.data_quality.template_name || "" });

    const timeDailySheet = workbook.addWorksheet("Time Management Daily");
    timeDailySheet.columns = [
      { header: "Date", key: "date" },
      { header: "Scheduled Slots", key: "scheduled_slots" },
      { header: "Scheduled Minutes", key: "scheduled_minutes" },
      { header: "Logged Slots", key: "logged_slots" },
      { header: "Coverage Rate (%)", key: "slot_log_coverage_rate" },
      { header: "Start Punctuality Rate (%)", key: "start_punctuality_rate" },
      { header: "Confirmed Unserved Minutes", key: "confirmed_unserved_minutes" },
      { header: "Estimated Unserved Minutes", key: "estimated_unserved_minutes_if_unlogged_closed" },
    ];
    tm.by_day.forEach((row) => timeDailySheet.addRow(row));

    const timeChartDataSheet = workbook.addWorksheet("Time Mgmt Chart Data");
    timeChartDataSheet.columns = [
      { header: "Date", key: "date" },
      { header: "Served Minutes", key: "served_minutes" },
      { header: "Unserved Minutes", key: "unserved_minutes" },
    ];
    tm.by_day.forEach((row) => {
      const scheduled = Number(row.scheduled_minutes || 0);
      const unserved = Math.max(
        0,
        Math.min(
          scheduled,
          Number(row.estimated_unserved_minutes_if_unlogged_closed || 0),
        ),
      );
      timeChartDataSheet.addRow({
        date: row.date,
        served_minutes: Math.max(0, scheduled - unserved),
        unserved_minutes: unserved,
      });
    });

    const timePieDataSheet = workbook.addWorksheet("Time Mgmt Pie Data");
    timePieDataSheet.columns = [
      { header: "Label", key: "label" },
      { header: "Minutes", key: "minutes" },
    ];
    const scheduledTotal = Number(tm.summary.scheduled_minutes || 0);
    const unservedTotal = Math.max(
      0,
      Math.min(
        scheduledTotal,
        Number(tm.summary.estimated_unserved_minutes_if_unlogged_closed || 0),
      ),
    );
    timePieDataSheet.addRow({ label: "Served", minutes: Math.max(0, scheduledTotal - unservedTotal) });
    timePieDataSheet.addRow({ label: "Unserved", minutes: unservedTotal });

    [summarySheet, trendSheet, borrowersSheet, incidentsSheet, timeSheet, timeDailySheet, timeChartDataSheet, timePieDataSheet].forEach((sheet) => {
      const header = sheet.getRow(1);
      header.font = { bold: true };
      fitColumns(sheet);
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const safeFrom = analytics.range.from.replace(/-/g, "");
    const safeTo = analytics.range.to.replace(/-/g, "");

    return {
      buffer: Buffer.from(buffer),
      fileName: `dashboard_analytics_${safeFrom}_${safeTo}.xlsx`,
    };
  }
}
