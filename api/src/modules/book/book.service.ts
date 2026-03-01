import ExcelJS from "exceljs";
import { Op, col, literal } from "sequelize";
import { BaseService } from "../../shared/base.service";
import sequelize from "../../shared/sequelize";
import { Book } from "./book.model";
import { Content } from "../content/content.model";

const baseBookInclude = [
  {
    association: "section",
    attributes: ["id", "name", "sheet_index", "description"],
  },
  {
    association: "contents",
    attributes: ["id", "name", "description"],
    through: { attributes: [] },
  },
];

const MAIN_DATA_HEADERS = [
  "የኮድ ቁጥር",
  "አርዕስት",
  "ደራሲ",
  "አሳታሚ",
  "የታተመበት ዓ.ም",
  "ተርጓሚ",
  "ቅጂ",
  "የለገሰው ሰው ስም",
  "ዋጋ",
  "የተረከበው ሰው ስም",
  "የተረከቡበት ወር",
  "የተረከቡበት ዓመት",
  "ይዘት",
  "ዲዛይን/ሥዕል",
  "እድሜ",
] as const;

const toCellValue = (value: unknown): string | number => {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return value;
  return String(value);
};

const safeSheetName = (name: string, existing: Set<string>) => {
  const cleaned = name.replace(/[\\/?*\[\]:]/g, " ").trim() || "Sheet";
  const base = cleaned.slice(0, 31);
  if (!existing.has(base)) {
    existing.add(base);
    return base;
  }

  let index = 2;
  while (index < 500) {
    const suffix = ` (${index})`;
    const candidate = `${base.slice(0, 31 - suffix.length)}${suffix}`;
    if (!existing.has(candidate)) {
      existing.add(candidate);
      return candidate;
    }
    index += 1;
  }

  throw new Error("Unable to generate unique sheet name");
};

const autoFitColumns = (worksheet: ExcelJS.Worksheet) => {
  worksheet.columns?.forEach((column) => {
    let maxLength = 10;
    column.eachCell?.({ includeEmpty: true }, (cell) => {
      const cellValue = cell.value == null ? "" : String(cell.value);
      if (cellValue.length > maxLength) {
        maxLength = cellValue.length;
      }
    });
    column.width = Math.min(48, maxLength + 2);
  });
};

const sanitizeText = (value: unknown, maxLength: number) => {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  if (!text) return null;
  return text.slice(0, maxLength);
};

const sanitizePrice = (value: unknown) => {
  if (value === null || value === undefined || value === "") return null;
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) return null;
  return numeric;
};

const normalizeAcquisitionEntries = (entries: unknown) => {
  if (!Array.isArray(entries)) return [];
  return entries.map((entry) => {
    const row = (entry || {}) as Record<string, unknown>;
    return {
      donor_name: sanitizeText(row.donor_name, 255),
      price: sanitizePrice(row.price),
      received_by: sanitizeText(row.received_by, 255),
      received_month: sanitizeText(row.received_month, 50),
      received_year: sanitizeText(row.received_year, 50),
    };
  });
};

const firstAcquisitionValues = (entries: any[]) => {
  const first = entries[0] || {};
  return {
    donor_name: first.donor_name ?? null,
    price: first.price ?? null,
    received_by: first.received_by ?? null,
    received_month: first.received_month ?? null,
    received_year: first.received_year ?? null,
  };
};

const hasLegacyAcquisitionFields = (data: Record<string, unknown>) =>
  "donor_name" in data ||
  "price" in data ||
  "received_by" in data ||
  "received_month" in data ||
  "received_year" in data;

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

const buildBookOrder = (sortBy?: string | null, sortOrder?: string | null) => {
  const direction = normalizeSortDirection(sortOrder);

  if (sortBy === "title") {
    return [
      [col("section.name"), "ASC"],
      [col("Book.title"), direction],
      [codeSortSegments("Book")[0], "ASC"],
      [codeSortSegments("Book")[1], "ASC"],
    ] as any;
  }

  if (sortBy === "author") {
    return [
      [col("section.name"), "ASC"],
      [col("Book.author"), direction],
      [codeSortSegments("Book")[0], "ASC"],
      [codeSortSegments("Book")[1], "ASC"],
      [col("Book.title"), "ASC"],
    ] as any;
  }

  if (sortBy === "section") {
    return [
      [col("section.name"), direction],
      [codeSortSegments("Book")[0], "ASC"],
      [codeSortSegments("Book")[1], "ASC"],
      [col("Book.title"), "ASC"],
    ] as any;
  }

  if (sortBy === "total_copies") {
    return [
      [col("section.name"), "ASC"],
      [col("Book.total_copies"), direction],
      [codeSortSegments("Book")[0], "ASC"],
      [codeSortSegments("Book")[1], "ASC"],
      [col("Book.title"), "ASC"],
    ] as any;
  }

  return [
    [col("section.name"), "ASC"],
    [codeSortSegments("Book")[0], direction],
    [codeSortSegments("Book")[1], direction],
    [col("Book.code"), direction],
    [col("Book.title"), "ASC"],
  ] as any;
};

export class BookService extends BaseService<Book> {
  constructor() {
    super(Book);
  }

  async create(data: any) {
    const { content_ids, ...bookData } = data;
    if ("total_copies" in bookData) {
      delete bookData.total_copies;
    }
    const acquisitionEntries = Array.isArray(bookData.acquisition_entries)
      ? normalizeAcquisitionEntries(bookData.acquisition_entries)
      : hasLegacyAcquisitionFields(bookData)
        ? normalizeAcquisitionEntries([bookData])
        : [];
    const fallbackValues = firstAcquisitionValues(acquisitionEntries);

    return sequelize.transaction(async (transaction) => {
      const book = await Book.create(
        {
          ...bookData,
          ...fallbackValues,
          acquisition_entries: acquisitionEntries,
          total_copies: acquisitionEntries.length || 1,
        },
        { transaction },
      );
      if (Array.isArray(content_ids)) {
        const contents = await Content.findAll({
          where: { id: content_ids },
          transaction,
        });
        await (book as any).setContents(contents, { transaction });
      }
      return Book.findByPk(book.id, { include: baseBookInclude, transaction });
    });
  }

  async update(id: string | number, data: any) {
    const { content_ids, ...bookData } = data;
    if ("total_copies" in bookData) {
      delete bookData.total_copies;
    }
    return sequelize.transaction(async (transaction) => {
      const book = await Book.findByPk(id, { transaction });
      if (!book) return null;

      const shouldRefreshAcquisitions =
        "acquisition_entries" in bookData || hasLegacyAcquisitionFields(bookData);

      if (shouldRefreshAcquisitions) {
        const acquisitionEntries = Array.isArray(bookData.acquisition_entries)
          ? normalizeAcquisitionEntries(bookData.acquisition_entries)
          : normalizeAcquisitionEntries([bookData]);

        Object.assign(bookData, {
          ...firstAcquisitionValues(acquisitionEntries),
          acquisition_entries: acquisitionEntries,
          total_copies: acquisitionEntries.length || 1,
        });
      }

      await book.update(bookData, { transaction });

      if (content_ids !== undefined) {
        const contents = Array.isArray(content_ids)
          ? await Content.findAll({
              where: { id: content_ids },
              transaction,
            })
          : [];
        await (book as any).setContents(contents, { transaction });
      }

      return Book.findByPk(book.id, { include: baseBookInclude, transaction });
    });
  }

  async findAll(filters: any = {}) {
    const { search, content_id, sort_by, sort_order, ...rest } = filters;
    const where: any = { ...rest };
    if (search) {
      where[Op.or] = [
        { title: { [Op.iLike]: `%${search}%` } },
        { author: { [Op.iLike]: `%${search}%` } },
        { code: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const include: any[] = [...baseBookInclude];
    if (content_id) {
      include[1] = {
        ...baseBookInclude[1],
        where: { id: content_id },
        required: true,
      };
    }

    return Book.findAll({
      where,
      include,
      order: buildBookOrder(sort_by, sort_order),
    });
  }

  async findAllPaginated(page: number, limit: number, filters: any = {}) {
    const offset = (page - 1) * limit;
    const { search, content_id, sort_by, sort_order, ...rest } = filters;
    const where: any = { ...rest };
    if (search) {
      where[Op.or] = [
        { title: { [Op.iLike]: `%${search}%` } },
        { author: { [Op.iLike]: `%${search}%` } },
        { code: { [Op.iLike]: `%${search}%` } },
      ];
    }

    if (content_id) {
      const contentMatches = await Book.findAll({
        attributes: ["id"],
        where,
        include: [
          {
            association: "contents",
            attributes: [],
            through: { attributes: [] },
            where: { id: content_id },
            required: true,
          },
        ],
        distinct: true,
      });

      const contentIds = contentMatches.map((book: any) => book.id);
      if (!contentIds.length) {
        return { rows: [], count: 0 };
      }
      where.id = { [Op.in]: contentIds };
    }

    const { rows, count } = await Book.findAndCountAll({
      where,
      offset,
      limit,
      include: [
        {
          association: "section",
          attributes: ["id", "name", "sheet_index", "description"],
        },
      ],
      distinct: true,
      subQuery: false,
      order: buildBookOrder(sort_by, sort_order),
    });

    const bookIds = rows.map((row: any) => row.id);
    if (bookIds.length) {
      const booksWithContents = await Book.findAll({
        where: { id: bookIds },
        include: [
          {
            association: "contents",
            attributes: ["id", "name", "description"],
            through: { attributes: [] },
          },
        ],
      });
      const contentsById = new Map(
        booksWithContents.map((book: any) => [book.id, book.contents || []]),
      );
      rows.forEach((row: any) => {
        row.setDataValue("contents", contentsById.get(row.id) || []);
      });
    }

    return { rows, count };
  }

  async findById(id: string | number): Promise<Book | null> {
    return Book.findByPk(id, { include: baseBookInclude });
  }

  async exportMainDataWorkbook() {
    const books = await Book.findAll({
      include: [
        {
          association: "section",
          attributes: ["id", "name", "sheet_index"],
        },
        {
          association: "contents",
          attributes: ["id", "name"],
          through: { attributes: [] },
        },
        {
          association: "copies",
          attributes: ["copy_label", "copy_number"],
        },
      ],
      order: [
        [col("section.name"), "ASC"],
        [codeSortSegments("Book")[0], "ASC"],
        [codeSortSegments("Book")[1], "ASC"],
        [col("Book.code"), "ASC"],
        ["title", "ASC"],
      ],
    });

    const grouped = new Map<string, any[]>();
    books.forEach((book: any) => {
      const sectionName = book.section?.name || "Unassigned";
      if (!grouped.has(sectionName)) grouped.set(sectionName, []);
      grouped.get(sectionName)?.push(book);
    });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Abuqelemsis";
    workbook.created = new Date();

    const usedSheetNames = new Set<string>();
    [...grouped.entries()].forEach(([sectionName, sectionBooks]) => {
      const worksheet = workbook.addWorksheet(
        safeSheetName(sectionName, usedSheetNames),
      );

      worksheet.addRow([...MAIN_DATA_HEADERS]);
      const header = worksheet.getRow(1);
      header.font = { bold: true };
      header.alignment = { vertical: "middle", horizontal: "center" };

      sectionBooks.forEach((book: any) => {
        const contentNames = (book.contents || [])
          .map((content: any) => content.name)
          .filter((name: string) => name)
          .join("፣ ");

        const copies =
          Array.isArray(book.copies) && book.copies.length ? [...book.copies] : [];
        const acquisitionEntries = Array.isArray(book.acquisition_entries)
          ? book.acquisition_entries
          : [];
        const rowCount = Math.max(
          copies.length,
          acquisitionEntries.length,
          book.total_copies || 1,
        );

        Array.from({ length: rowCount }).forEach((_, index) => {
          const copy = copies[index];
          const entry = acquisitionEntries[index] || {};
          const fallbackCopy = book.total_copies > 1 ? `ቅ${index + 1}` : "";
          const copyLabel =
            copy?.copy_label ||
            (copy?.copy_number != null ? `ቅ${copy.copy_number}` : fallbackCopy);

          worksheet.addRow([
            toCellValue(book.code),
            toCellValue(book.title),
            toCellValue(book.author),
            toCellValue(book.publisher),
            toCellValue(book.published_year),
            toCellValue(book.translator),
            toCellValue(copyLabel),
            toCellValue(entry.donor_name ?? book.donor_name),
            toCellValue(entry.price ?? book.price),
            toCellValue(entry.received_by ?? book.received_by),
            toCellValue(entry.received_month ?? book.received_month),
            toCellValue(entry.received_year ?? book.received_year),
            toCellValue(contentNames),
            toCellValue(book.design_illustration),
            toCellValue(book.age_range),
          ]);
        });
      });

      autoFitColumns(worksheet);
    });

    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
    return {
      fileName: `main_data_export_${Date.now()}.xlsx`,
      buffer,
    };
  }
}
