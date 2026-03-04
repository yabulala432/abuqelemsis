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

type DateRange = {
  from: string;
  to: string;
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
  librarian_performance: Array<{
    user_id: string;
    full_name: string;
    loans_issued: number;
    returns_processed: number;
    attendance_logs: number;
    late_arrivals: number;
    punctuality_rate: number;
  }>;
};

const dayMs = 24 * 60 * 60 * 1000;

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
      librarians,
      attendanceLogs,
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
      User.findAll({
        where: {
          role: {
            [Op.in]: ["LIBRARIAN", "ADMIN", "SUPER_ADMIN"],
          },
          is_active: true,
        },
        attributes: ["id", "full_name", "email", "role"],
      }),
      LibrarianAttendanceLog.findAll({
        where: { service_date: { [Op.between]: [range.from, range.to] } },
        attributes: ["id", "user_id", "service_date", "arrival_time"],
        include: [
          {
            association: "slot",
            attributes: ["id", "start_time"],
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

    const librarianMap = new Map<string, {
      user_id: string;
      full_name: string;
      loans_issued: number;
      returns_processed: number;
      attendance_logs: number;
      late_arrivals: number;
      punctuality_rate: number;
    }>();

    librarians.forEach((user) => {
      librarianMap.set(user.id, {
        user_id: user.id,
        full_name: user.full_name,
        loans_issued: 0,
        returns_processed: 0,
        attendance_logs: 0,
        late_arrivals: 0,
        punctuality_rate: 100,
      });
    });

    loansIssued.forEach((loan) => {
      const row = librarianMap.get(loan.issued_by_user_id);
      if (row) row.loans_issued += 1;
    });

    returnsInRange.forEach((loan) => {
      if (!loan.returned_by_user_id) return;
      const row = librarianMap.get(loan.returned_by_user_id);
      if (row) row.returns_processed += 1;
    });

    attendanceLogs.forEach((log: any) => {
      const row = librarianMap.get(log.user_id);
      if (!row) return;

      row.attendance_logs += 1;

      if (!log.arrival_time || !log.slot?.start_time) return;

      const scheduled = new Date(`${log.service_date}T${log.slot.start_time}:00.000Z`);
      const arrived = new Date(log.arrival_time);
      if (!Number.isNaN(scheduled.getTime()) && !Number.isNaN(arrived.getTime()) && arrived > scheduled) {
        row.late_arrivals += 1;
      }
    });

    librarianMap.forEach((row) => {
      const onTime = row.attendance_logs - row.late_arrivals;
      row.punctuality_rate = row.attendance_logs
        ? clampRate((onTime / row.attendance_logs) * 100)
        : 100;
    });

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
      librarian_performance: Array.from(librarianMap.values())
        .sort((a, b) => {
          if (b.loans_issued !== a.loans_issued) return b.loans_issued - a.loans_issued;
          if (a.punctuality_rate !== b.punctuality_rate) return b.punctuality_rate - a.punctuality_rate;
          return a.full_name.localeCompare(b.full_name);
        }),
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

    const librariansSheet = workbook.addWorksheet("Librarian Performance");
    librariansSheet.columns = [
      { header: "Librarian", key: "full_name" },
      { header: "Loans Issued", key: "loans_issued" },
      { header: "Returns Processed", key: "returns_processed" },
      { header: "Attendance Logs", key: "attendance_logs" },
      { header: "Late Arrivals", key: "late_arrivals" },
      { header: "Punctuality Rate (%)", key: "punctuality_rate" },
    ];
    analytics.librarian_performance.forEach((row) => librariansSheet.addRow(row));

    [summarySheet, trendSheet, borrowersSheet, incidentsSheet, librariansSheet].forEach((sheet) => {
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
