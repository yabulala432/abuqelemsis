import ExcelJS from "exceljs";
import { Op, col, fn, literal } from "sequelize";
import * as XLSX from "xlsx";
import { BadRequestError } from "../../errors/errors";
import { BaseService } from "../../shared/base.service";
import sequelize from "../../shared/sequelize";
import {
  normalizeEthiopicEquivalents,
  normalizeEthiopicEquivalentsNullable,
} from "../../utils/ethiopic-normalize";
import { Book } from "./book.model";
import { Content } from "../content/content.model";
import { Section } from "../section/section.model";
import { BookCopy } from "../book-copy/book-copy.model";
import { BookContent } from "../book-content/book-content.model";
import { BookLoan } from "../lending/book-loan.model";
import { BookIncident } from "../lending/book-incident.model";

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
  "ይዘት",
  "ዲዛይን/ሥዕል",
  "እድሜ",
] as const;

type ImportAcquisitionEntry = {
  donor_name: string | null;
  price: number | null;
  received_by: string | null;
  received_date: string | null;
  published_year: string | null;
};

type ImportCopyDraft = {
  label: string | null;
  published_year: string | null;
};

type MainDataImportDraft = {
  key: string;
  section_name: string;
  code: string;
  title: string;
  author: string | null;
  publisher: string | null;
  published_year: string | null;
  translator: string | null;
  donor_name: string | null;
  price: number | null;
  received_by: string | null;
  design_illustration: string | null;
  age_range: string | null;
  copy_drafts: ImportCopyDraft[];
  content_names: Set<string>;
  acquisition_entries: ImportAcquisitionEntry[];
};

type MainDataImportSummary = {
  rows_processed: number;
  rows_skipped: number;
  sections_created: number;
  contents_created: number;
  books_created: number;
  books_updated: number;
  copies_created: number;
  content_links_created: number;
};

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

const normalizeHeader = (value: unknown) => {
  const text = sanitizeText(value, 255);
  if (!text) return null;
  return text.replace(/[\s,፣،\-]+/g, "");
};

const parseCopyNumber = (label: string | null) => {
  if (!label) return null;
  const match = label.match(/(\d+)/);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isNaN(value) ? null : value;
};

const parseContents = (value: string | null): string[] => {
  if (!value) return [];
  return value
    .split(/[,፣]+/)
    .map((item) => item.trim())
    .filter(Boolean);
};

const findHeaderIndex = (row: unknown[], needles: string[]) => {
  return row.findIndex((cell) => {
    const normalized = normalizeHeader(cell);
    if (!normalized) return false;
    return needles.some((needle) => normalized.includes(needle));
  });
};

const normalizeCopyLabel = (label: string | null) => {
  if (!label) return null;
  return label.trim().toLowerCase();
};

const acquisitionSignature = (entry: ImportAcquisitionEntry) =>
  [
    entry.donor_name || "",
    entry.price == null ? "" : String(entry.price),
    entry.received_by || "",
    entry.received_date || "",
  ].join("|");

const isEmptyAcquisitionEntry = (entry: ImportAcquisitionEntry) =>
  !entry.donor_name &&
  entry.price == null &&
  !entry.received_by &&
  !entry.received_date;

const compactAcquisitionEntries = (entries: ImportAcquisitionEntry[]) =>
  entries.filter((entry) => !isEmptyAcquisitionEntry(entry));

const mergeAcquisitionEntries = (
  existing: ImportAcquisitionEntry[],
  incoming: ImportAcquisitionEntry[],
) => {
  const merged = [...compactAcquisitionEntries(existing)];
  const signatures = new Set(merged.map(acquisitionSignature));

  compactAcquisitionEntries(incoming).forEach((entry) => {
    const signature = acquisitionSignature(entry);
    if (signatures.has(signature)) return;
    signatures.add(signature);
    merged.push(entry);
  });

  return merged;
};

const parseMainDataImportWorkbook = (fileBuffer: Buffer) => {
  const workbook = XLSX.read(fileBuffer, { type: "buffer", cellDates: false });
  const drafts = new Map<string, MainDataImportDraft>();
  let rowsProcessed = 0;
  let rowsSkipped = 0;

  workbook.SheetNames.forEach((sheetName) => {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) return;

    const data = XLSX.utils.sheet_to_json<any[]>(sheet, {
      header: 1,
      raw: true,
      defval: null,
    });

    if (!data.length) return;

    let headerRowIndex = -1;
    let headerRow: unknown[] = [];

    for (let i = 0; i < Math.min(10, data.length); i += 1) {
      const row = data[i] || [];
      const hasCode = row.some((cell) =>
        (normalizeHeader(cell) || "").includes("የኮድቁጥር"),
      );
      const hasTitle = row.some((cell) =>
        (normalizeHeader(cell) || "").includes("አርዕስት"),
      );
      if (!hasCode || !hasTitle) continue;

      headerRowIndex = i;
      headerRow = row;
      break;
    }

    if (headerRowIndex === -1) return;

    const codeIdx = findHeaderIndex(headerRow, ["የኮድቁጥር"]);
    const titleIdx = findHeaderIndex(headerRow, ["አርዕስት"]);
    const authorIdx = findHeaderIndex(headerRow, ["ደራሲ"]);
    const publisherIdx = findHeaderIndex(headerRow, ["አሳታሚ"]);
    const publishedYearIdx = findHeaderIndex(headerRow, ["የታተመበትዓ.ም"]);
    const translatorIdx = findHeaderIndex(headerRow, ["ተርጓሚ"]);
    const copyIdx = findHeaderIndex(headerRow, ["ቅጂ"]);
    const donorIdx = findHeaderIndex(headerRow, ["የለገሰውሰውስም"]);
    const priceIdx = findHeaderIndex(headerRow, ["ዋጋ"]);
    const receivedByIdx = findHeaderIndex(headerRow, ["የተረከበውሰውስም"]);
    const contentIdx = findHeaderIndex(headerRow, ["ይዘት"]);
    const designIdx = findHeaderIndex(headerRow, ["ዲዛይን", "ሥዕል"]);
    const ageIdx = findHeaderIndex(headerRow, ["እድሜ"]);

    if (codeIdx === -1 || titleIdx === -1) return;

    for (let i = headerRowIndex + 1; i < data.length; i += 1) {
      const row = data[i] || [];
      const code = sanitizeText(row[codeIdx], 100);
      const title = sanitizeText(row[titleIdx], 255);

      if (!code || !title) {
        rowsSkipped += 1;
        continue;
      }

      rowsProcessed += 1;

      const sectionName = sanitizeText(sheetName, 255) || "Unassigned";
      const key = `${sectionName}::${code}::${title}`;

      let draft = drafts.get(key);
      if (!draft) {
        draft = {
          key,
          section_name: sectionName,
          code,
          title,
          author: authorIdx === -1 ? null : sanitizeText(row[authorIdx], 255),
          publisher:
            publisherIdx === -1 ? null : sanitizeText(row[publisherIdx], 255),
          published_year:
            publishedYearIdx === -1
              ? null
              : sanitizeText(row[publishedYearIdx], 50),
          translator:
            translatorIdx === -1 ? null : sanitizeText(row[translatorIdx], 255),
          donor_name: donorIdx === -1 ? null : sanitizeText(row[donorIdx], 255),
          price: priceIdx === -1 ? null : sanitizePrice(row[priceIdx]),
          received_by:
            receivedByIdx === -1 ? null : sanitizeText(row[receivedByIdx], 255),
          design_illustration:
            designIdx === -1 ? null : sanitizeText(row[designIdx], 255),
          age_range: ageIdx === -1 ? null : sanitizeText(row[ageIdx], 50),
          copy_drafts: [],
          content_names: new Set<string>(),
          acquisition_entries: [],
        };
        drafts.set(key, draft);
      }

      if (!draft.author && authorIdx !== -1) {
        draft.author = sanitizeText(row[authorIdx], 255);
      }
      if (!draft.publisher && publisherIdx !== -1) {
        draft.publisher = sanitizeText(row[publisherIdx], 255);
      }
      if (!draft.published_year && publishedYearIdx !== -1) {
        draft.published_year = sanitizeText(row[publishedYearIdx], 50);
      }
      if (!draft.translator && translatorIdx !== -1) {
        draft.translator = sanitizeText(row[translatorIdx], 255);
      }
      if (!draft.design_illustration && designIdx !== -1) {
        draft.design_illustration = sanitizeText(row[designIdx], 255);
      }
      if (!draft.age_range && ageIdx !== -1) {
        draft.age_range = sanitizeText(row[ageIdx], 50);
      }

      // Each row = one copy; capture per-row published_year alongside the copy label
      const rowPublishedYear =
        publishedYearIdx === -1
          ? null
          : sanitizeText(row[publishedYearIdx], 50);
      const copyLabel = copyIdx === -1 ? null : sanitizeText(row[copyIdx], 50);
      draft.copy_drafts.push({ label: copyLabel, published_year: rowPublishedYear });

      if (contentIdx !== -1) {
        const contentNames = parseContents(sanitizeText(row[contentIdx], 1200));
        contentNames.forEach((name) => draft?.content_names.add(name));
      }

      const acquisitionEntry: ImportAcquisitionEntry = {
        donor_name: donorIdx === -1 ? null : sanitizeText(row[donorIdx], 255),
        price: priceIdx === -1 ? null : sanitizePrice(row[priceIdx]),
        received_by:
          receivedByIdx === -1 ? null : sanitizeText(row[receivedByIdx], 255),
        received_date: null,
        published_year: rowPublishedYear,
      };

      if (!isEmptyAcquisitionEntry(acquisitionEntry)) {
        draft.acquisition_entries.push(acquisitionEntry);
      }
    }
  });

  return {
    drafts: [...drafts.values()],
    rowsProcessed,
    rowsSkipped,
  };
};

const normalizeAcquisitionEntries = (entries: unknown) => {
  if (!Array.isArray(entries)) return [];
  return entries.map((entry) => {
    const row = (entry || {}) as Record<string, unknown>;
    return {
      donor_name: sanitizeText(row.donor_name, 255),
      price: sanitizePrice(row.price),
      received_by: sanitizeText(row.received_by, 255),
      received_date: sanitizeText(row.received_date, 50),
      published_year: sanitizeText(row.published_year, 50),
    };
  });
};

const firstAcquisitionValues = (entries: any[]) => {
  const first = entries[0] || {};
  return {
    donor_name: first.donor_name ?? null,
    price: first.price ?? null,
    received_by: first.received_by ?? null,
  };
};

const hasLegacyAcquisitionFields = (data: Record<string, unknown>) =>
  "donor_name" in data ||
  "price" in data ||
  "received_by" in data;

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

  private async buildAvailabilityByBookId(bookIds: string[]) {
    const result = new Map<string, any>();
    const uniqueIds = [...new Set(bookIds.filter(Boolean))];
    if (!uniqueIds.length) return result;

    const [copyCountRows, borrowedRows, holdRows, incidentRows] =
      await Promise.all([
        BookCopy.findAll({
          attributes: ["book_id", "status", [fn("COUNT", col("id")), "count"]],
          where: { book_id: { [Op.in]: uniqueIds } },
          group: ["book_id", "status"],
          raw: true,
        }) as unknown as Promise<
          Array<{ book_id: string; status: string; count: string | number }>
        >,
        BookLoan.findAll({
          attributes: [
            [col("book_copy.book_id"), "book_id"],
            [fn("COUNT", col("BookLoan.id")), "count"],
          ],
          where: { status: "BORROWED", returned_at: null },
          include: [
            {
              association: "book_copy",
              attributes: [],
              required: true,
              where: { book_id: { [Op.in]: uniqueIds } },
            },
          ],
          group: [col("book_copy.book_id")],
          raw: true,
        }) as unknown as Promise<
          Array<{ book_id: string; count: string | number }>
        >,
        BookIncident.findAll({
          attributes: [
            [col("book_copy.book_id"), "book_id"],
            [
              fn("COUNT", literal('DISTINCT "BookIncident"."book_copy_id"')),
              "count",
            ],
          ],
          where: { resolved: false },
          include: [
            {
              association: "book_copy",
              attributes: [],
              required: true,
              where: { book_id: { [Op.in]: uniqueIds }, status: "AVAILABLE" },
            },
          ],
          group: [col("book_copy.book_id")],
          raw: true,
        }) as unknown as Promise<
          Array<{ book_id: string; count: string | number }>
        >,
        BookIncident.findAll({
          attributes: [
            [col("book_copy.book_id"), "book_id"],
            "incident_type",
            [fn("COUNT", col("BookIncident.id")), "count"],
          ],
          where: { resolved: false },
          include: [
            {
              association: "book_copy",
              attributes: [],
              required: true,
              where: { book_id: { [Op.in]: uniqueIds } },
            },
          ],
          group: [col("book_copy.book_id"), "incident_type"],
          raw: true,
        }) as unknown as Promise<
          Array<{
            book_id: string;
            incident_type: string;
            count: string | number;
          }>
        >,
      ]);

    const copyCountsByBook = new Map<string, Record<string, number>>();
    copyCountRows.forEach((row) => {
      const bookId = row.book_id;
      const status = row.status;
      const count = Number(row.count || 0);
      if (!bookId || !status) return;
      const existing = copyCountsByBook.get(bookId) || {};
      existing[status] =
        (existing[status] || 0) + (Number.isFinite(count) ? count : 0);
      copyCountsByBook.set(bookId, existing);
    });

    const borrowedByBook = new Map<string, number>();
    borrowedRows.forEach((row) => {
      const bookId = row.book_id;
      const count = Number(row.count || 0);
      if (!bookId) return;
      borrowedByBook.set(bookId, Number.isFinite(count) ? count : 0);
    });

    const holdByBook = new Map<string, number>();
    holdRows.forEach((row) => {
      const bookId = row.book_id;
      const count = Number(row.count || 0);
      if (!bookId) return;
      holdByBook.set(bookId, Number.isFinite(count) ? count : 0);
    });

    const incidentsByBook = new Map<
      string,
      { total: number; by_type: Record<string, number> }
    >();
    incidentRows.forEach((row) => {
      const bookId = row.book_id;
      if (!bookId) return;
      const count = Number(row.count || 0);
      const type = row.incident_type || "OTHER";
      const current = incidentsByBook.get(bookId) || { total: 0, by_type: {} };
      const safeCount = Number.isFinite(count) ? count : 0;
      current.total += safeCount;
      current.by_type[type] = (current.by_type[type] || 0) + safeCount;
      incidentsByBook.set(bookId, current);
    });

    uniqueIds.forEach((bookId) => {
      const statusCounts = copyCountsByBook.get(bookId) || {};
      const physicalAvailable = statusCounts.AVAILABLE || 0;
      const damaged = statusCounts.DAMAGED || 0;
      const missing = statusCounts.LOST || 0;
      const totalCopies = Object.values(statusCounts).reduce(
        (sum, value) => sum + (Number(value) || 0),
        0,
      );

      const borrowed = borrowedByBook.get(bookId) || 0;
      const onHold = holdByBook.get(bookId) || 0;
      const incidents = incidentsByBook.get(bookId) || {
        total: 0,
        by_type: {},
      };

      const availableNow = Math.max(0, physicalAvailable - borrowed - onHold);

      result.set(bookId, {
        total_copies: totalCopies,
        physical_available_copies: physicalAvailable,
        available_now: availableNow,
        borrowed_copies: borrowed,
        damaged_copies: damaged,
        missing_copies: missing,
        on_hold_copies: onHold,
        unresolved_incidents: incidents.total,
        unresolved_incidents_by_type: incidents.by_type,
      });
    });

    return result;
  }

  async create(data: any) {
    const { content_ids, ...bookData } = data;
    if ("total_copies" in bookData) {
      delete bookData.total_copies;
    }

    if (typeof bookData.title === "string") {
      bookData.title_norm = normalizeEthiopicEquivalents(bookData.title);
    }
    if (bookData.author !== undefined) {
      bookData.author_norm = normalizeEthiopicEquivalentsNullable(
        bookData.author,
      );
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

    if (typeof bookData.title === "string") {
      bookData.title_norm = normalizeEthiopicEquivalents(bookData.title);
    }
    if (bookData.author !== undefined) {
      bookData.author_norm = normalizeEthiopicEquivalentsNullable(
        bookData.author,
      );
    }

    return sequelize.transaction(async (transaction) => {
      const book = await Book.findByPk(id, { transaction });
      if (!book) return null;

      const shouldRefreshAcquisitions =
        "acquisition_entries" in bookData ||
        hasLegacyAcquisitionFields(bookData);

      if (shouldRefreshAcquisitions) {
        const acquisitionEntries = Array.isArray(bookData.acquisition_entries)
          ? normalizeAcquisitionEntries(bookData.acquisition_entries)
          : normalizeAcquisitionEntries([bookData]);

        Object.assign(bookData, {
          ...firstAcquisitionValues(acquisitionEntries),
          acquisition_entries: acquisitionEntries,
          total_copies: acquisitionEntries.length || 1,
        });

        // Sync published_year from acquisition_entries to book_copies
        const existingCopies = await BookCopy.findAll({
          where: { book_id: book.id },
          order: [["copy_number", "ASC"], ["created_at", "ASC"]],
          transaction,
        });

        await Promise.all(
          acquisitionEntries.map((entry: any, index: number) => {
            const copy = existingCopies[index];
            if (copy && entry.published_year !== undefined) {
              return copy.update({ published_year: entry.published_year }, { transaction });
            }
            return Promise.resolve();
          }),
        );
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
    const { search, content_id, include_copies, sort_by, sort_order, ...rest } =
      filters;
    const where: any = { ...rest };
    const rawSearch = search == null ? null : String(search).trim();
    if (rawSearch) {
      const normalizedSearch = normalizeEthiopicEquivalents(rawSearch);
      where[Op.or] = [
        { title_norm: { [Op.iLike]: `%${normalizedSearch}%` } },
        { author_norm: { [Op.iLike]: `%${normalizedSearch}%` } },
        { title: { [Op.iLike]: `%${rawSearch}%` } },
        { author: { [Op.iLike]: `%${rawSearch}%` } },
        { code: { [Op.iLike]: `%${rawSearch}%` } },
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
    if (include_copies) {
      include.push({
        association: "copies",
        attributes: ["id", "copy_label", "copy_number", "status", "book_id", "published_year"],
      });
    } else {
      // Always include copies with published_year for acquisition_entries merging
      include.push({
        association: "copies",
        attributes: ["id", "published_year"],
      });
    }

    const books = await Book.findAll({
      where,
      include,
      order: buildBookOrder(sort_by, sort_order),
    });

    // Merge published_year from copies into acquisition_entries
    books.forEach((book: any) => {
      const copies = book.copies || [];
      const acquisitionEntries = Array.isArray(book.acquisition_entries)
        ? book.acquisition_entries
        : [];

      if (copies.length && acquisitionEntries.length) {
        const mergedEntries = acquisitionEntries.map((entry: any, index: number) => {
          const copy = copies[index];
          return {
            ...entry,
            published_year: entry.published_year ?? copy?.published_year ?? null,
          };
        });
        book.setDataValue("acquisition_entries", mergedEntries);
      }

      // Remove copies from response if not explicitly requested
      if (!include_copies) {
        book.setDataValue("copies", undefined);
      }
    });

    return books;
  }

  async findAllPaginated(page: number, limit: number, filters: any = {}) {
    const offset = (page - 1) * limit;
    const { search, content_id, include_copies, sort_by, sort_order, ...rest } =
      filters;
    const where: any = { ...rest };
    const rawSearch = search == null ? null : String(search).trim();
    if (rawSearch) {
      const normalizedSearch = normalizeEthiopicEquivalents(rawSearch);
      where[Op.or] = [
        { title_norm: { [Op.iLike]: `%${normalizedSearch}%` } },
        { author_norm: { [Op.iLike]: `%${normalizedSearch}%` } },
        { title: { [Op.iLike]: `%${rawSearch}%` } },
        { author: { [Op.iLike]: `%${rawSearch}%` } },
        { code: { [Op.iLike]: `%${rawSearch}%` } },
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
      });

      const contentIds = contentMatches.map((book: any) => book.id);
      if (!contentIds.length) {
        return { rows: [], count: 0 };
      }
      where.id = { [Op.in]: contentIds };
    }

    const bookInclude = [
      {
        association: "section",
        attributes: ["id", "name", "sheet_index", "description"],
      },
    ];

    const { rows, count } = await Book.findAndCountAll({
      where,
      offset,
      limit,
      include: bookInclude,
      distinct: true,
      subQuery: false,
      order: buildBookOrder(sort_by, sort_order),
    });

    const bookIds = rows.map((row: any) => row.id);

    // Fetch copies separately (like contents)
    if (bookIds.length) {
      const copyAttributes = include_copies
        ? ["id", "copy_label", "copy_number", "status", "book_id", "published_year"]
        : ["id", "published_year"];

      const booksWithCopies = await Book.findAll({
        where: { id: bookIds },
        include: [
          {
            association: "copies",
            attributes: copyAttributes,
          },
        ],
      });
      const copiesById = new Map(
        booksWithCopies.map((book: any) => [book.id, book.copies || []]),
      );
      rows.forEach((row: any) => {
        row.setDataValue("copies", copiesById.get(row.id) || []);
      });
    }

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

    if (bookIds.length) {
      const availabilityById = await this.buildAvailabilityByBookId(bookIds);
      rows.forEach((row: any) => {
        const availability = availabilityById.get(row.id);
        if (availability) {
          row.setDataValue("availability", availability);
        }
      });
    }

    // Merge published_year from copies into acquisition_entries
    rows.forEach((row: any) => {
      const copies = row.copies || [];
      const acquisitionEntries = Array.isArray(row.acquisition_entries)
        ? row.acquisition_entries
        : [];

      if (copies.length && acquisitionEntries.length) {
        const mergedEntries = acquisitionEntries.map((entry: any, index: number) => {
          const copy = copies[index];
          return {
            ...entry,
            published_year: entry.published_year ?? copy?.published_year ?? null,
          };
        });
        row.setDataValue("acquisition_entries", mergedEntries);
      }

      // Remove copies from response if not explicitly requested
      if (!include_copies) {
        row.setDataValue("copies", undefined);
      }
    });

    return { rows, count };
  }

  async findById(id: string | number): Promise<Book | null> {
    return Book.findByPk(id, { include: baseBookInclude });
  }

  async importMainDataWorkbook(
    fileBuffer: Buffer,
  ): Promise<MainDataImportSummary> {
    if (!Buffer.isBuffer(fileBuffer) || fileBuffer.length === 0) {
      throw new BadRequestError("Please upload a non-empty Excel file.");
    }

    let parsed: ReturnType<typeof parseMainDataImportWorkbook>;
    try {
      parsed = parseMainDataImportWorkbook(fileBuffer);
    } catch {
      throw new BadRequestError("Invalid Excel file.");
    }

    if (!parsed.drafts.length) {
      throw new BadRequestError("No valid book rows found in Excel file.");
    }

    const summary: MainDataImportSummary = {
      rows_processed: parsed.rowsProcessed,
      rows_skipped: parsed.rowsSkipped,
      sections_created: 0,
      contents_created: 0,
      books_created: 0,
      books_updated: 0,
      copies_created: 0,
      content_links_created: 0,
    };

    await sequelize.transaction(async (transaction) => {
      const sectionRows = await Section.findAll({ transaction });
      const contentRows = await Content.findAll({ transaction });

      const sectionMap = new Map(
        sectionRows.map((section) => [
          section.name.trim().toLowerCase(),
          section,
        ]),
      );
      const contentMap = new Map(
        contentRows.map((content) => [
          content.name.trim().toLowerCase(),
          content,
        ]),
      );

      for (const draft of parsed.drafts) {
        const sectionName = draft.section_name || "Unassigned";
        const sectionKey = sectionName.trim().toLowerCase();
        let section = sectionMap.get(sectionKey);
        if (!section) {
          section = await Section.create(
            {
              name: sectionName,
              description: null,
            },
            { transaction },
          );
          sectionMap.set(sectionKey, section);
          summary.sections_created += 1;
        }

        const contentIds: string[] = [];
        const uniqueContentNames = [...draft.content_names];
        for (const contentName of uniqueContentNames) {
          const key = contentName.trim().toLowerCase();
          let content = contentMap.get(key);
          if (!content) {
            content = await Content.create(
              {
                name: contentName,
                description: null,
              },
              { transaction },
            );
            contentMap.set(key, content);
            summary.contents_created += 1;
          }
          contentIds.push(content.id);
        }

        let book = await Book.findOne({
          where: {
            code: draft.code,
            title: draft.title,
            section_id: section.id,
          },
          transaction,
        });

        const normalizedIncomingEntries = compactAcquisitionEntries(
          normalizeAcquisitionEntries(
            draft.acquisition_entries,
          ) as ImportAcquisitionEntry[],
        );

        if (!book) {
          const fallbackEntry = normalizedIncomingEntries[0] || {
            donor_name: draft.donor_name,
            price: draft.price,
            received_by: draft.received_by,
          };

          book = await Book.create(
            {
              code: draft.code,
              title: draft.title,
              title_norm: normalizeEthiopicEquivalents(draft.title),
              author: draft.author,
              author_norm: normalizeEthiopicEquivalentsNullable(draft.author),
              publisher: draft.publisher,
              translator: draft.translator,
              donor_name: fallbackEntry.donor_name ?? null,
              price: fallbackEntry.price ?? null,
              received_by: fallbackEntry.received_by ?? null,
              acquisition_entries: normalizedIncomingEntries,
              design_illustration: draft.design_illustration,
              age_range: draft.age_range,
              total_copies: Math.max(
                draft.copy_drafts.length,
                normalizedIncomingEntries.length,
                1,
              ),
              section_id: section.id,
            },
            { transaction },
          );
          summary.books_created += 1;
        } else {
          const mergedEntries = mergeAcquisitionEntries(
            compactAcquisitionEntries(
              normalizeAcquisitionEntries(
                (book as any).acquisition_entries,
              ) as ImportAcquisitionEntry[],
            ),
            normalizedIncomingEntries,
          );
          const fallbackEntry = mergedEntries[0] || null;

          await book.update(
            {
              author: draft.author ?? book.author ?? null,
              author_norm:
                draft.author !== null && draft.author !== undefined
                  ? normalizeEthiopicEquivalentsNullable(draft.author)
                  : (book.author_norm ??
                    normalizeEthiopicEquivalentsNullable(book.author)),
              publisher: draft.publisher ?? book.publisher ?? null,
              translator: draft.translator ?? book.translator ?? null,
              donor_name: fallbackEntry?.donor_name ?? book.donor_name ?? null,
              price: fallbackEntry?.price ?? book.price ?? null,
              received_by:
                fallbackEntry?.received_by ?? book.received_by ?? null,
              acquisition_entries: mergedEntries,
              design_illustration:
                draft.design_illustration ?? book.design_illustration ?? null,
              age_range: draft.age_range ?? book.age_range ?? null,
              total_copies: Math.max(
                Number(book.total_copies || 0),
                draft.copy_drafts.length,
                mergedEntries.length,
                1,
              ),
              title_norm:
                book.title_norm ?? normalizeEthiopicEquivalents(book.title),
            },
            { transaction },
          );
          summary.books_updated += 1;
        }

        if (!book) {
          continue;
        }
        const currentBook = book;

        if (contentIds.length) {
          const uniqueContentIds = [...new Set(contentIds)];
          const existingLinks = await BookContent.findAll({
            where: {
              book_id: currentBook.id,
              content_id: { [Op.in]: uniqueContentIds },
            },
            attributes: ["content_id"],
            transaction,
          });
          const existingContentSet = new Set(
            existingLinks.map((link) => link.content_id),
          );
          const newContentLinks = uniqueContentIds
            .filter((contentId) => !existingContentSet.has(contentId))
            .map((content_id) => ({
              book_id: currentBook.id,
              content_id,
            }));

          if (newContentLinks.length) {
            await BookContent.bulkCreate(newContentLinks, { transaction });
            summary.content_links_created += newContentLinks.length;
          }
        }

        const existingCopies = await BookCopy.findAll({
          where: { book_id: currentBook.id },
          attributes: ["copy_label", "copy_number"],
          transaction,
        });
        const existingCopyLabels = new Set(
          existingCopies
            .map((copy) => normalizeCopyLabel(copy.copy_label || null))
            .filter((label): label is string => Boolean(label)),
        );
        let maxCopyNumber = existingCopies.reduce((max, copy) => {
          const value =
            copy.copy_number ?? parseCopyNumber(copy.copy_label || null) ?? 0;
          return value > max ? value : max;
        }, 0);

        const copiesToCreate: Array<{
          book_id: string;
          copy_label: string;
          copy_number: number | null;
          published_year: string | null;
        }> = [];

        draft.copy_drafts.forEach((copyDraft) => {
          const label = sanitizeText(copyDraft.label, 50);
          if (!label) return;

          const normalized = normalizeCopyLabel(label);
          if (!normalized || existingCopyLabels.has(normalized)) return;

          const parsedCopyNumber = parseCopyNumber(label);
          if (parsedCopyNumber && parsedCopyNumber > maxCopyNumber) {
            maxCopyNumber = parsedCopyNumber;
          }

          existingCopyLabels.add(normalized);
          copiesToCreate.push({
            book_id: currentBook.id,
            copy_label: label,
            copy_number: parsedCopyNumber,
            published_year: copyDraft.published_year,
          });
        });

        const targetCopyCount = Math.max(
          draft.copy_drafts.length,
          normalizedIncomingEntries.length,
          1,
        );
        let copyCountAfterImport =
          existingCopies.length + copiesToCreate.length;

        while (copyCountAfterImport < targetCopyCount) {
          maxCopyNumber += 1;
          const generatedLabel = `ቅ${maxCopyNumber}`;
          const normalized = normalizeCopyLabel(generatedLabel)!;
          if (existingCopyLabels.has(normalized)) continue;

          existingCopyLabels.add(normalized);
          copiesToCreate.push({
            book_id: currentBook.id,
            copy_label: generatedLabel,
            copy_number: maxCopyNumber,
            published_year: draft.published_year,
          });
          copyCountAfterImport += 1;
        }

        if (copiesToCreate.length) {
          await BookCopy.bulkCreate(copiesToCreate, { transaction });
          summary.copies_created += copiesToCreate.length;
        }

        const effectiveCopyCount =
          existingCopies.length + copiesToCreate.length;
        const expectedTotalCopies = Math.max(
          Number(currentBook.total_copies || 0),
          targetCopyCount,
          effectiveCopyCount,
          1,
        );
        if (currentBook.total_copies !== expectedTotalCopies) {
          await currentBook.update(
            {
              total_copies: expectedTotalCopies,
            },
            { transaction },
          );
        }
      }
    });

    return summary;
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
          attributes: ["copy_label", "copy_number", "published_year"],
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
          Array.isArray(book.copies) && book.copies.length
            ? [...book.copies]
            : [];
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
            toCellValue(copy?.published_year ?? null),
            toCellValue(book.translator),
            toCellValue(copyLabel),
            toCellValue(entry.donor_name ?? book.donor_name),
            toCellValue(entry.price ?? book.price),
            toCellValue(entry.received_by ?? book.received_by),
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

  async exportCatalogPdfHtml(): Promise<string> {
    const books = await Book.findAll({
      include: [
        {
          association: "section",
          attributes: ["id", "name", "sheet_index"],
        },
        {
          association: "copies",
          attributes: ["id", "copy_label", "copy_number", "status"],
        },
      ],
      order: [
        [col("section.sheet_index"), "ASC"],
        [col("section.name"), "ASC"],
        [codeSortSegments("Book")[0], "ASC"],
        [codeSortSegments("Book")[1], "ASC"],
        [col("Book.code"), "ASC"],
        ["title", "ASC"],
      ],
    });

    const extractCleanCodeNumber = (code?: string | null): string => {
      if (!code) return "";
      const trimmed = String(code).trim();
      const match = trimmed.match(/\d+[\d.]*/);
      return match ? match[0] : trimmed;
    };

    const getSectionIndex = (section?: any): number => {
      if (section?.sheet_index != null && !Number.isNaN(Number(section.sheet_index))) {
        return Number(section.sheet_index);
      }
      if (section?.name) {
        const match = section.name.match(/\((\d+)\)/) || section.name.match(/(\d+)/);
        if (match) {
          const parsed = parseInt(match[1], 10);
          if (!Number.isNaN(parsed)) return parsed;
        }
      }
      return 9999;
    };

    const escapeHtml = (str?: any): string => {
      if (str == null) return "";
      return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
    };

    const sectionMap = new Map<string, { section: any; books: any[] }>();
    books.forEach((book: any) => {
      const section = book.section || {
        id: "unassigned",
        name: "ያልተመደበ",
        sheet_index: 9999,
      };
      const key = section.id || section.name;
      if (!sectionMap.has(key)) {
        sectionMap.set(key, { section, books: [] });
      }
      sectionMap.get(key)!.books.push(book);
    });

    const groups = Array.from(sectionMap.values()).map(({ section, books: sBooks }) => {
      const sectionIndex = getSectionIndex(section);
      // Sort books within section by clean code number
      sBooks.sort((a: any, b: any) => {
        const cleanA = extractCleanCodeNumber(a.code);
        const cleanB = extractCleanCodeNumber(b.code);
        const cmp = cleanA.localeCompare(cleanB, undefined, { numeric: true, sensitivity: "base" });
        if (cmp !== 0) return cmp;
        return (a.title || "").localeCompare(b.title || "");
      });

      const totalCopies = sBooks.reduce((sum: number, b: any) => {
        const count = b.total_copies || (Array.isArray(b.copies) ? b.copies.length : 0) || 1;
        return sum + count;
      }, 0);

      return {
        section,
        sectionIndex,
        books: sBooks,
        totalCopies,
      };
    });

    // Sort sections: section 0 first, then section 1, etc.
    groups.sort((a, b) => {
      if (a.sectionIndex !== b.sectionIndex) {
        return a.sectionIndex - b.sectionIndex;
      }
      return String(a.section?.name || "").localeCompare(String(b.section?.name || ""));
    });

    const totalBooksCount = books.length;
    const grandTotalCopies = groups.reduce((acc, g) => acc + g.totalCopies, 0);

    const sectionsHtml = groups
      .map((group, groupIdx) => {
        const isLast = groupIdx === groups.length - 1;
        const rowsHtml = group.books
          .map((book: any, idx: number) => {
            const itemNo = idx + 1;
            const title = escapeHtml(book.title || "-");
            const author = (book.author || "").trim();
            const translator = (book.translator || "").trim();
            const authorTranslator = escapeHtml(
              author && translator
                ? `${author} / ${translator}`
                : author || translator || "-",
            );
            const count =
              book.total_copies || (Array.isArray(book.copies) ? book.copies.length : 0) || 1;
            const code = escapeHtml(extractCleanCodeNumber(book.code));

            return `
              <tr>
                <td style="width:5%;text-align:center;font-weight:600;color:#64748b;">${itemNo}</td>
                <td style="width:44%;text-align:left;">${title}</td>
                <td style="width:30%;text-align:left;color:#334155;">${authorTranslator}</td>
                <td style="width:8%;text-align:center;font-weight:600;">${count}</td>
                <td style="width:13%;text-align:center;font-family:Consolas,monospace;font-weight:700;color:#0369a1;">${code}</td>
              </tr>
            `;
          })
          .join("");

        return `
          <section class="pdf-section ${isLast ? "last-section" : ""}" id="section-${group.sectionIndex}">
            <table class="catalog-table">
              <thead>
                <tr class="section-repeat-row">
                  <th colspan="5" class="section-repeat-th">
                    <div class="section-repeat-content">
                      <span class="section-repeat-title">ክፍል፦ ${escapeHtml(group.section?.name || "ክፍል")}</span>
                      <span class="section-repeat-meta">ጠቅላላ መጻሕፍት: <strong>${group.books.length}</strong> | ጠቅላላ ቅጂዎች: <strong>${group.totalCopies}</strong></span>
                    </div>
                  </th>
                </tr>
                <tr class="column-header-row">
                  <th style="width:5%;text-align:center;">ተ.ቁ</th>
                  <th style="width:44%;text-align:left;">የመፅሐፉ-ስም</th>
                  <th style="width:30%;text-align:left;">ደራሲ/ተርጓሚ</th>
                  <th style="width:8%;text-align:center;">ብዛት</th>
                  <th style="width:13%;text-align:center;">የኮድ-ቁጥር</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
              </tbody>
              <tfoot>
                <tr class="footer-summary-row">
                  <td colspan="3" style="text-align:right;font-weight:bold;color:#334155;">የክፍሉ ድምር ብዛት:</td>
                  <td style="text-align:center;font-weight:bold;color:#0f172a;">${group.totalCopies}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </section>
        `;
      })
      .join("");

    return `<!DOCTYPE html>
<html lang="am">
<head>
  <meta charset="utf-8" />
  <title>የመጻሕፍት ዝርዝር ካታሎግ - Abuqelemsis</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 10mm 10mm 12mm 10mm;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0; padding: 0; background: #e2e8f0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Nyala", "Noto Sans Ethiopic", "Abyssinica SIL", Arial, sans-serif;
      color: #0f172a;
      -webkit-print-color-adjust: exact; print-color-adjust: exact;
    }
    .screen-toolbar {
      position: sticky; top: 0; z-index: 9999; background: #1e293b; color: #fff;
      padding: 10px 20px; display: flex; align-items: center; justify-content: space-between;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15); font-size: 14px;
    }
    .btn {
      padding: 8px 16px; border-radius: 6px; border: none; cursor: pointer;
      font-weight: 600; font-size: 13px; font-family: inherit;
    }
    .btn-primary { background: #2563eb; color: #fff; }
    .btn-secondary { background: #334155; color: #f1f5f9; }
    .document-wrapper {
      max-width: 210mm; margin: 20px auto; background: #fff;
      padding: 12mm; box-shadow: 0 4px 20px rgba(0,0,0,0.08); min-height: 297mm;
    }
    .doc-header {
      border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 18px;
      display: flex; justify-content: space-between; align-items: flex-end;
    }
    .doc-header h1 { margin: 0 0 4px 0; font-size: 20px; font-weight: 800; color: #0f172a; }
    .doc-header p { margin: 0; font-size: 13px; color: #475569; }
    .doc-meta { text-align: right; font-size: 11px; color: #64748b; line-height: 1.4; }
    .pdf-section { margin-bottom: 24px; page-break-after: always; break-after: page; }
    .pdf-section.last-section { page-break-after: auto; break-after: auto; margin-bottom: 0; }
    .section-repeat-row { page-break-inside: avoid !important; break-inside: avoid !important; }
    .section-repeat-th {
      background: #f1f5f9 !important; color: #0f172a !important; border: 1.5px solid #64748b !important;
      border-bottom: 2px solid #0284c7 !important; padding: 8px 10px !important; text-align: left;
    }
    .section-repeat-content { display: flex; justify-content: space-between; align-items: center; width: 100%; }
    .section-repeat-title { font-size: 14px; font-weight: 800; color: #0f172a; letter-spacing: -0.2px; }
    .section-repeat-meta {
      font-size: 11px; font-weight: 600; color: #334155; background: #ffffff;
      padding: 2px 8px; border-radius: 4px; border: 1px solid #cbd5e1;
    }
    .catalog-table { width: 100%; border-collapse: collapse; page-break-inside: auto; font-size: 11px; line-height: 1.35; }
    .catalog-table thead { display: table-header-group; }
    .catalog-table tr { page-break-inside: avoid; break-inside: avoid; }
    .catalog-table th { background: #f8fafc; color: #1e293b; font-weight: 700; border: 1px solid #94a3b8; padding: 6px 8px; }
    .catalog-table td { border: 1px solid #cbd5e1; padding: 5px 8px; vertical-align: middle; color: #1e293b; }
    .catalog-table tbody tr:nth-child(even) { background-color: #f8fafc; }
    .footer-summary-row { background: #f1f5f9; font-weight: 700; page-break-inside: avoid; break-inside: avoid; }
    .footer-summary-row td { border-top: 2px solid #64748b; padding: 6px 8px; }
    @media print {
      body { background: #fff !important; }
      .no-print, .screen-toolbar { display: none !important; }
      .document-wrapper { max-width: 100% !important; margin: 0 !important; padding: 0 !important; box-shadow: none !important; }
      .pdf-section { page-break-after: always !important; break-after: page !important; }
      .pdf-section.last-section { page-break-after: auto !important; break-after: auto !important; }
      .section-repeat-row { page-break-inside: avoid !important; break-inside: avoid !important; }
      .section-repeat-th {
        background: #f1f5f9 !important; border: 1.5px solid #64748b !important;
        border-bottom: 2px solid #0284c7 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important;
      }
      .section-repeat-title { color: #0f172a !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      .section-repeat-meta {
        background: #ffffff !important; color: #334155 !important; border: 1px solid #cbd5e1 !important;
        -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important;
      }
    }
  </style>
</head>
<body>
  <div class="screen-toolbar no-print">
    <div><strong>የመጻሕፍት ካታሎግ ፒዲኤፍ (PDF Export)</strong> | ክፍሎች: ${groups.length} | መጻሕፍት: ${totalBooksCount} | ቅጂዎች: ${grandTotalCopies}</div>
    <div>
      <button class="btn btn-primary" onclick="window.print()">🖨️ አስቀምጥ እንደ ፒዲኤፍ / እትም (Save as PDF)</button>
      <button class="btn btn-secondary" onclick="window.close()">✕ ዝጋ</button>
    </div>
  </div>
  <div class="document-wrapper">
    <header class="doc-header">
      <div>
        <h1>አቡቀለምሲስ ቤተ-መጻሕፍት</h1>
        <p>የመጻሕፍት ካታሎግ ዝርዝር (በክፍል እና በኮድ ቅደም-ተከተል)</p>
      </div>
      <div class="doc-meta">
        <div><strong>ጠቅላላ ክፍሎች:</strong> ${groups.length}</div>
        <div><strong>ጠቅላላ መጻሕፍት:</strong> ${totalBooksCount} | <strong>ጠቅላላ ቅጂዎች:</strong> ${grandTotalCopies}</div>
        <div><strong>የወጣበት ቀን:</strong> ${new Date().toLocaleDateString("en-CA")}</div>
      </div>
    </header>
    ${sectionsHtml}
  </div>
  <script>
    window.addEventListener('DOMContentLoaded', function () {
      setTimeout(function () { window.focus(); window.print(); }, 350);
    });
  </script>
</body>
</html>`;
  }
}
