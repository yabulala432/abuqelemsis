import ExcelJS from "exceljs";
import { Op, col, literal } from "sequelize";
import sequelize from "../../shared/sequelize";
import { Book } from "../book/book.model";
import { InventoryCount, InventoryCountStatus } from "./inventory-count.model";
import { InventoryCountItem } from "./inventory-count-item.model";

type ReportRow = {
  item_id: string;
  book_id: string;
  code: string;
  title: string;
  author: string | null;
  section: string | null;
  expected_count: number;
  actual_count: number | null;
  difference: number;
  status: "NOT_COUNTED" | "MATCHED" | "MISSING" | "INCREASED";
  missing_quantity: number;
  increased_quantity: number;
  notes: string | null;
};

type InventoryCountReport = {
  total_expected: number;
  total_actual: number;
  total_difference: number;
  not_counted_items: number;
  matched_items: number;
  mismatched_items: number;
  missing_books: number;
  increased_books: number;
  missing_quantity: number;
  increased_quantity: number;
  rows: ReportRow[];
};

const asNumber = (value: unknown) => Number(value || 0);

const toIsoDateTime = (value?: Date | null) => {
  if (!value) return "-";
  return value.toISOString();
};

const buildDetailedReport = (items: any[]): InventoryCountReport => {
  const rows: ReportRow[] = items.map((item) => {
    const expected = asNumber(item.expected_count);
    const actual =
      item.actual_count === null || item.actual_count === undefined
        ? null
        : asNumber(item.actual_count);
    const difference = actual === null ? -expected : actual - expected;

    const status: ReportRow["status"] =
      actual === null
        ? "NOT_COUNTED"
        : difference === 0
          ? "MATCHED"
          : difference < 0
            ? "MISSING"
            : "INCREASED";

    return {
      item_id: item.id,
      book_id: item.book_id,
      code: item.book?.code || "-",
      title: item.book?.title || "-",
      author: item.book?.author || null,
      section: item.book?.section?.name || null,
      expected_count: expected,
      actual_count: actual,
      difference,
      status,
      missing_quantity: difference < 0 ? Math.abs(difference) : 0,
      increased_quantity: difference > 0 ? difference : 0,
      notes: item.notes || null,
    };
  });

  let total_expected = 0;
  let total_actual = 0;
  let not_counted_items = 0;
  let matched_items = 0;
  let mismatched_items = 0;
  let missing_books = 0;
  let increased_books = 0;
  let missing_quantity = 0;
  let increased_quantity = 0;

  rows.forEach((row) => {
    total_expected += row.expected_count;
    if (row.actual_count !== null) {
      total_actual += row.actual_count;
    }

    if (row.status === "NOT_COUNTED") {
      not_counted_items += 1;
      mismatched_items += 1;
      missing_books += 1;
      missing_quantity += row.expected_count;
      return;
    }

    if (row.status === "MATCHED") {
      matched_items += 1;
      return;
    }

    mismatched_items += 1;
    if (row.status === "MISSING") {
      missing_books += 1;
      missing_quantity += row.missing_quantity;
    }
    if (row.status === "INCREASED") {
      increased_books += 1;
      increased_quantity += row.increased_quantity;
    }
  });

  return {
    total_expected,
    total_actual,
    total_difference: total_actual - total_expected,
    not_counted_items,
    matched_items,
    mismatched_items,
    missing_books,
    increased_books,
    missing_quantity,
    increased_quantity,
    rows,
  };
};

const fitColumns = (worksheet: ExcelJS.Worksheet) => {
  worksheet.columns?.forEach((column) => {
    let maxLength = 10;
    column.eachCell?.({ includeEmpty: true }, (cell) => {
      const value = cell.value == null ? "" : String(cell.value);
      if (value.length > maxLength) {
        maxLength = value.length;
      }
    });
    column.width = Math.min(48, maxLength + 2);
  });
};

const addRowsSheet = (
  workbook: ExcelJS.Workbook,
  name: string,
  rows: ReportRow[],
) => {
  const ws = workbook.addWorksheet(name);
  ws.columns = [
    { header: "Code", key: "code", width: 18 },
    { header: "Title", key: "title", width: 36 },
    { header: "Author", key: "author", width: 24 },
    { header: "Section", key: "section", width: 24 },
    { header: "Expected", key: "expected_count", width: 12 },
    { header: "Actual", key: "actual_count", width: 12 },
    { header: "Difference", key: "difference", width: 12 },
    { header: "Status", key: "status", width: 14 },
    { header: "Missing Qty", key: "missing_quantity", width: 14 },
    { header: "Increased Qty", key: "increased_quantity", width: 14 },
    { header: "Notes", key: "notes", width: 24 },
  ];

  rows.forEach((row) => {
    ws.addRow({
      ...row,
      actual_count: row.actual_count ?? "",
      author: row.author || "",
      section: row.section || "",
      notes: row.notes || "",
    });
  });

  const header = ws.getRow(1);
  header.font = { bold: true };
  header.alignment = { vertical: "middle", horizontal: "center" };
};

type SortDirection = "ASC" | "DESC";

const normalizeSortDirection = (value?: string | null): SortDirection =>
  String(value || "").toUpperCase() === "DESC" ? "DESC" : "ASC";

const codeSortSegments = (tableAlias: string) => [
  literal(
    `COALESCE(NULLIF(split_part(regexp_replace("${tableAlias}"."code", '^[^.]+\\.', ''), '.', 1), ''), '0')::int`,
  ),
  literal(
    `COALESCE(NULLIF(split_part(regexp_replace("${tableAlias}"."code", '^[^.]+\\.', ''), '.', 2), ''), '0')::int`,
  ),
];

const buildInventoryItemOrder = (sortBy?: string | null, sortOrder?: string | null) => {
  const direction = normalizeSortDirection(sortOrder);

  if (sortBy === "title") {
    return [
      [col("book.section.name"), "ASC"],
      [col("book.title"), direction],
      [codeSortSegments("book")[0], "ASC"],
      [codeSortSegments("book")[1], "ASC"],
    ] as any;
  }

  if (sortBy === "author") {
    return [
      [col("book.section.name"), "ASC"],
      [col("book.author"), direction],
      [codeSortSegments("book")[0], "ASC"],
      [codeSortSegments("book")[1], "ASC"],
      [col("book.title"), "ASC"],
    ] as any;
  }

  if (sortBy === "expected_count") {
    return [
      [col("InventoryCountItem.expected_count"), direction],
      [codeSortSegments("book")[0], "ASC"],
      [codeSortSegments("book")[1], "ASC"],
      [col("book.title"), "ASC"],
    ] as any;
  }

  if (sortBy === "actual_count") {
    return [
      [col("InventoryCountItem.actual_count"), direction],
      [codeSortSegments("book")[0], "ASC"],
      [codeSortSegments("book")[1], "ASC"],
      [col("book.title"), "ASC"],
    ] as any;
  }

  return [
    [col("book.section.name"), "ASC"],
    [codeSortSegments("book")[0], direction],
    [codeSortSegments("book")[1], direction],
    [col("book.code"), direction],
    [col("book.title"), "ASC"],
  ] as any;
};

export class InventoryCountService {
  async createCount(payload: {
    section_id: string;
    count_date: string;
    notes?: string | null;
    status?: InventoryCountStatus;
    started_at?: string | null;
  }) {
    return sequelize.transaction(async (transaction) => {
      const count = await InventoryCount.create(
        {
          section_id: payload.section_id,
          count_date: payload.count_date,
          notes: payload.notes ?? null,
          status: payload.status ?? "IN_PROGRESS",
          started_at: payload.started_at
            ? new Date(payload.started_at)
            : new Date(),
        },
        { transaction },
      );

      const books = await Book.findAll({
        attributes: ["id", "total_copies"],
        where: { section_id: payload.section_id },
        transaction,
        order: [
          [codeSortSegments("Book")[0], "ASC"],
          [codeSortSegments("Book")[1], "ASC"],
          [col("Book.title"), "ASC"],
        ],
      });

      const items = books.map((book) => ({
        count_id: count.id,
        book_id: book.id,
        expected_count: book.total_copies,
        actual_count: null,
        notes: null,
      }));

      if (items.length) {
        const batchSize = 500;
        for (let i = 0; i < items.length; i += batchSize) {
          await InventoryCountItem.bulkCreate(items.slice(i, i + batchSize), {
            transaction,
          });
        }
      }

      return InventoryCount.findByPk(count.id, {
        transaction,
        include: [
          {
            association: "section",
            attributes: ["id", "name", "sheet_index"],
          },
        ],
      });
    });
  }

  async findAll() {
    return InventoryCount.findAll({
      include: [
        {
          association: "section",
          attributes: ["id", "name", "sheet_index"],
        },
      ],
      order: [["count_date", "DESC"], [col("section.name"), "ASC"]],
    });
  }

  async findById(id: string) {
    return InventoryCount.findByPk(id, {
      include: [
        {
          association: "section",
          attributes: ["id", "name", "sheet_index"],
        },
      ],
    });
  }

  async updateCount(id: string, data: any) {
    const count = await InventoryCount.findByPk(id);
    if (!count) return null;

    const payload: any = { ...data };
    if (payload.started_at) payload.started_at = new Date(payload.started_at);
    if (payload.ended_at) payload.ended_at = new Date(payload.ended_at);

    return count.update(payload);
  }

  async listItems(countId: string, options: any = {}) {
    const { search, status, sort_by, sort_order } = options;
    const where: any = { count_id: countId };

    if (status === "NOT_COUNTED") {
      where.actual_count = null;
    } else if (status === "MATCHED") {
      where.actual_count = { [Op.not]: null };
      where[Op.and] = [
        literal(`"InventoryCountItem"."actual_count" = "InventoryCountItem"."expected_count"`),
      ];
    } else if (status === "MISSING") {
      where.actual_count = { [Op.not]: null };
      where[Op.and] = [
        literal(`"InventoryCountItem"."actual_count" < "InventoryCountItem"."expected_count"`),
      ];
    } else if (status === "INCREASED") {
      where.actual_count = { [Op.not]: null };
      where[Op.and] = [
        literal(`"InventoryCountItem"."actual_count" > "InventoryCountItem"."expected_count"`),
      ];
    }

    return InventoryCountItem.findAll({
      where,
      include: [
        {
          association: "book",
          attributes: [
            "id",
            "code",
            "title",
            "author",
            "total_copies",
            "section_id",
          ],
          include: [
            {
              association: "section",
              attributes: ["id", "name", "sheet_index"],
            },
          ],
          ...(search
            ? {
                where: {
                  [Op.or]: [
                    { code: { [Op.iLike]: `%${search}%` } },
                    { title: { [Op.iLike]: `%${search}%` } },
                    { author: { [Op.iLike]: `%${search}%` } },
                  ],
                },
                required: true,
              }
            : {}),
        },
      ],
      order: buildInventoryItemOrder(sort_by, sort_order),
    });
  }

  async updateItem(countId: string, itemId: string, data: any) {
    const item = await InventoryCountItem.findOne({
      where: { id: itemId, count_id: countId },
    });
    if (!item) return null;

    return item.update(data);
  }

  async deleteCount(id: string) {
    return sequelize.transaction(async (transaction) => {
      const count = await InventoryCount.findByPk(id, { transaction });
      if (!count) return null;
      await count.destroy({ transaction });
      return count;
    });
  }

  private async loadReportData(countId: string) {
    const count = await InventoryCount.findByPk(countId, {
      include: [
        {
          association: "section",
          attributes: ["id", "name", "sheet_index"],
        },
      ],
    });
    if (!count) return null;

    const items = await InventoryCountItem.findAll({
      where: { count_id: countId },
      attributes: [
        "id",
        "book_id",
        "expected_count",
        "actual_count",
        "notes",
      ],
      include: [
        {
          association: "book",
          attributes: ["id", "code", "title", "author"],
          include: [
            {
              association: "section",
              attributes: ["name"],
            },
          ],
        },
      ],
      order: [
        [col("book.section.name"), "ASC"],
        [codeSortSegments("book")[0], "ASC"],
        [codeSortSegments("book")[1], "ASC"],
        [{ model: Book, as: "book" }, "code", "ASC"],
        [{ model: Book, as: "book" }, "title", "ASC"],
      ],
    });

    return { count, items };
  }

  async report(countId: string) {
    const data = await this.loadReportData(countId);
    if (!data) return null;
    return buildDetailedReport(data.items as any[]);
  }

  async exportReportWorkbook(countId: string) {
    const data = await this.loadReportData(countId);
    if (!data) return null;

    const report = buildDetailedReport(data.items as any[]);
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Abuqelemsis";
    workbook.created = new Date();

    const summary = workbook.addWorksheet("Summary");
    summary.columns = [
      { header: "Metric", key: "metric", width: 36 },
      { header: "Value", key: "value", width: 20 },
    ];

    const metrics = [
      ["Section", (data.count as any).section?.name || "-"],
      ["Count Date", (data.count as any).count_date],
      ["Status", data.count.status],
      ["Started At", toIsoDateTime(data.count.started_at)],
      ["Ended At", toIsoDateTime(data.count.ended_at)],
      ["Generated At", new Date().toISOString()],
      ["Total Expected", report.total_expected],
      ["Total Actual", report.total_actual],
      ["Total Difference", report.total_difference],
      ["Not Counted Items", report.not_counted_items],
      ["Matched Items", report.matched_items],
      ["Mismatched Items", report.mismatched_items],
      ["Books Missing (rows)", report.missing_books],
      ["Books Increased (rows)", report.increased_books],
      ["Total Missing Quantity", report.missing_quantity],
      ["Total Increased Quantity", report.increased_quantity],
    ];

    metrics.forEach(([metric, value]) => summary.addRow({ metric, value }));
    summary.getRow(1).font = { bold: true };

    addRowsSheet(workbook, "All Items", report.rows);
    addRowsSheet(
      workbook,
      "Not Counted",
      report.rows.filter((row) => row.status === "NOT_COUNTED"),
    );
    addRowsSheet(
      workbook,
      "Missing",
      report.rows.filter((row) => row.status === "MISSING"),
    );
    addRowsSheet(
      workbook,
      "Increased",
      report.rows.filter((row) => row.status === "INCREASED"),
    );
    addRowsSheet(
      workbook,
      "Mismatched",
      report.rows.filter((row) => row.status !== "MATCHED"),
    );

    workbook.worksheets.forEach((ws) => fitColumns(ws));

    const fileBuffer = Buffer.from(await workbook.xlsx.writeBuffer());
    return {
      fileName: `inventory-report-${(data.count as any).count_date}-${((data.count as any).section?.name || "section").replace(/[^a-zA-Z0-9-_]+/g, "_")}-${Date.now()}.xlsx`,
      buffer: fileBuffer,
      report,
    };
  }
}
