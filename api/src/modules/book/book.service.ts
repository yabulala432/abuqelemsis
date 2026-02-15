import ExcelJS from "exceljs";
import { Op } from "sequelize";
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
    column.eachCell({ includeEmpty: true }, (cell) => {
      const cellValue = cell.value == null ? "" : String(cell.value);
      if (cellValue.length > maxLength) {
        maxLength = cellValue.length;
      }
    });
    column.width = Math.min(48, maxLength + 2);
  });
};

export class BookService extends BaseService<Book> {
  constructor() {
    super(Book);
  }

  async create(data: any) {
    const { content_ids, ...bookData } = data;
    return sequelize.transaction(async (transaction) => {
      const book = await Book.create(bookData, { transaction });
      if (Array.isArray(content_ids)) {
        const contents = await Content.findAll({
          where: { id: content_ids },
          transaction,
        });
        await book.setContents(contents, { transaction });
      }
      return Book.findByPk(book.id, { include: baseBookInclude, transaction });
    });
  }

  async update(id: string | number, data: any) {
    const { content_ids, ...bookData } = data;
    return sequelize.transaction(async (transaction) => {
      const book = await Book.findByPk(id, { transaction });
      if (!book) return null;
      await book.update(bookData, { transaction });

      if (content_ids !== undefined) {
        const contents = Array.isArray(content_ids)
          ? await Content.findAll({
              where: { id: content_ids },
              transaction,
            })
          : [];
        await book.setContents(contents, { transaction });
      }

      return Book.findByPk(book.id, { include: baseBookInclude, transaction });
    });
  }

  async findAll(filters: any = {}) {
    const { search, content_id, ...rest } = filters;
    const where: any = { ...rest };
    if (search) {
      where[Op.or] = [
        { title: { [Op.iLike]: `%${search}%` } },
        { author: { [Op.iLike]: `%${search}%` } },
        { code: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const include = [...baseBookInclude];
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
      order: [["created_at", "DESC"]],
    });
  }

  async findAllPaginated(page: number, limit: number, filters: any = {}) {
    const offset = (page - 1) * limit;
    const { search, content_id, ...rest } = filters;
    const where: any = { ...rest };
    if (search) {
      where[Op.or] = [
        { title: { [Op.iLike]: `%${search}%` } },
        { author: { [Op.iLike]: `%${search}%` } },
        { code: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const include = [...baseBookInclude];
    if (content_id) {
      include[1] = {
        ...baseBookInclude[1],
        where: { id: content_id },
        required: true,
      };
    }

    return Book.findAndCountAll({
      where,
      offset,
      limit,
      include,
      distinct: true,
      order: [["created_at", "DESC"]],
    });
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
        ["code", "ASC"],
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
            : [null];

        copies.forEach((copy: any, index: number) => {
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
            toCellValue(book.donor_name),
            toCellValue(book.price),
            toCellValue(book.received_by),
            toCellValue(book.received_month),
            toCellValue(book.received_year),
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
