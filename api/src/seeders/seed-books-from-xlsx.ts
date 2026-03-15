import path from "path";
import * as XLSX from "xlsx";

import sequelize from "../shared/sequelize";
import SectionFactory, { Section } from "../modules/section/section.model";
import ContentFactory, { Content } from "../modules/content/content.model";
import BookFactory, { Book } from "../modules/book/book.model";
import BookCopyFactory, {
  BookCopy,
} from "../modules/book-copy/book-copy.model";
import BookContentFactory, {
  BookContent,
} from "../modules/book-content/book-content.model";
import {
  normalizeEthiopicEquivalents,
  normalizeEthiopicEquivalentsNullable,
} from "../utils/ethiopic-normalize";

const EXCEL_PATH = path.resolve(
  "/home/yeabsira/Documents/Side-Project/abuqelemsis/main_data.xlsx",
);

type ExtractedRow = {
  sheetName: string;
  code: string;
  title: string;
  author: string | null;
  publisher: string | null;
  published_year: string | null;
  translator: string | null;
  donor_name: string | null;
  price: number | null;
  received_by: string | null;
  received_month: string | null;
  received_year: string | null;
  design_illustration: string | null;
  age_range: string | null;
  copy_label: string | null;
  content_names: string[];
};

type BookDraft = {
  key: string;
  section_id: string;
  code: string;
  title: string;
  author: string | null;
  publisher: string | null;
  published_year: string | null;
  translator: string | null;
  donor_name: string | null;
  price: number | null;
  received_by: string | null;
  received_month: string | null;
  received_year: string | null;
  design_illustration: string | null;
  age_range: string | null;
  total_copies: number;
  content_names: Set<string>;
  copies: { copy_label: string | null; copy_number: number | null }[];
};

const normalizeString = (value: unknown): string | null => {
  if (value == null) return null;
  const str = String(value).replace(/\s+/g, " ").trim();
  return str.length ? str : null;
};

const normalizeHeader = (value: unknown): string | null => {
  const str = normalizeString(value);
  if (!str) return null;
  return str.replace(/[\s,፣،\-]+/g, "");
};

const normalizeNumber = (value: unknown): number | null => {
  if (value == null) return null;
  if (typeof value === "number") {
    if (Number.isNaN(value)) return null;
    return value;
  }
  const str = String(value).trim();
  if (!str) return null;
  const cleaned = str.replace(/[^0-9.]/g, "");
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  return Number.isNaN(parsed) ? null : parsed;
};

const parseCopyNumber = (label: string | null): number | null => {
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
    .filter((item) => item.length);
};

const findHeaderIndex = (row: unknown[], needles: string[]): number => {
  return row.findIndex((cell) => {
    const normalized = normalizeHeader(cell);
    if (!normalized) return false;
    return needles.some((needle) => normalized.includes(needle));
  });
};

const getRelevantSheetNames = (workbook: XLSX.WorkBook): string[] => {
  return workbook.SheetNames.filter((name) => {
    const match = name.match(/\((\d+)\)/);
    if (!match) return false;
    const idx = Number(match[1]);
    return Number.isFinite(idx) && idx >= 0 && idx <= 8;
  });
};

const extractRows = (): ExtractedRow[] => {
  const workbook = XLSX.readFile(EXCEL_PATH, { cellDates: false });
  const rows: ExtractedRow[] = [];

  const sheetNames = getRelevantSheetNames(workbook);

  sheetNames.forEach((sheetName) => {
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

    for (let i = 0; i < Math.min(5, data.length); i += 1) {
      const row = data[i] || [];
      const normalizedRow = row.map((cell) => normalizeHeader(cell));
      if (normalizedRow.some((cell) => cell && cell.includes("የኮድቁጥር"))) {
        headerRowIndex = i;
        headerRow = row;
        break;
      }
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
    const receivedMonthIdx = findHeaderIndex(headerRow, ["የተረከቡበትወር"]);
    const receivedYearIdx = findHeaderIndex(headerRow, ["የተረከቡበትዓመት"]);
    const contentIdx = findHeaderIndex(headerRow, ["ይዘት"]);
    const designIdx = findHeaderIndex(headerRow, ["ዲዛይን", "ሥዕል"]);
    const ageIdx = findHeaderIndex(headerRow, ["እድሜ"]);

    if (codeIdx === -1 || titleIdx === -1) return;

    for (let r = headerRowIndex + 1; r < data.length; r += 1) {
      const row = data[r] || [];
      const code = normalizeString(row[codeIdx]);
      const title = normalizeString(row[titleIdx]);
      if (!code || !title) continue;

      rows.push({
        sheetName,
        code,
        title,
        author: authorIdx === -1 ? null : normalizeString(row[authorIdx]),
        publisher:
          publisherIdx === -1 ? null : normalizeString(row[publisherIdx]),
        published_year:
          publishedYearIdx === -1
            ? null
            : normalizeString(row[publishedYearIdx]),
        translator:
          translatorIdx === -1 ? null : normalizeString(row[translatorIdx]),
        donor_name: donorIdx === -1 ? null : normalizeString(row[donorIdx]),
        price: priceIdx === -1 ? null : normalizeNumber(row[priceIdx]),
        received_by:
          receivedByIdx === -1 ? null : normalizeString(row[receivedByIdx]),
        received_month:
          receivedMonthIdx === -1
            ? null
            : normalizeString(row[receivedMonthIdx]),
        received_year:
          receivedYearIdx === -1 ? null : normalizeString(row[receivedYearIdx]),
        design_illustration:
          designIdx === -1 ? null : normalizeString(row[designIdx]),
        age_range: ageIdx === -1 ? null : normalizeString(row[ageIdx]),
        copy_label: copyIdx === -1 ? null : normalizeString(row[copyIdx]),
        content_names:
          contentIdx === -1
            ? []
            : parseContents(normalizeString(row[contentIdx])),
      });
    }
  });

  return rows;
};

async function seedFromExcel() {
  try {
    SectionFactory(sequelize);
    ContentFactory(sequelize);
    BookFactory(sequelize);
    BookContentFactory(sequelize);
    BookCopyFactory(sequelize);

    await sequelize.authenticate();
    await sequelize.sync({ alter: true });

    const rawRows = extractRows();
    if (!rawRows.length) {
      console.log("No rows found in the Excel file.");
      return;
    }

    await BookCopy.destroy({ where: {}, truncate: true, cascade: true });
    await BookContent.destroy({ where: {}, truncate: true, cascade: true });
    await Book.destroy({ where: {}, truncate: true, cascade: true });
    await Content.destroy({ where: {}, truncate: true, cascade: true });
    await Section.destroy({ where: {}, truncate: true, cascade: true });

    const workbook = XLSX.readFile(EXCEL_PATH, { cellDates: false });
    const sheetNames = getRelevantSheetNames(workbook);
    const sectionRecords = sheetNames.map((name) => {
      const match = name.match(/\((\d+)\)/);
      const sheetIndex = match ? Number(match[1]) : null;
      return {
        name,
        sheet_index: Number.isNaN(sheetIndex) ? null : sheetIndex,
        description: null,
      };
    });

    const sections = await Section.bulkCreate(sectionRecords, {
      returning: true,
    });
    const sectionMap = new Map<string, string>();
    sections.forEach((section) => {
      sectionMap.set(section.name, section.id);
    });

    const contentNameSet = new Set<string>();
    const bookMap = new Map<string, BookDraft>();

    rawRows.forEach((row) => {
      const sectionId = sectionMap.get(row.sheetName);
      if (!sectionId) return;

      row.content_names.forEach((content) => contentNameSet.add(content));

      const key = `${sectionId}::${row.code}::${row.title}`;
      const existing = bookMap.get(key);
      if (!existing) {
        const draft: BookDraft = {
          key,
          section_id: sectionId,
          code: row.code,
          title: row.title,
          author: row.author,
          publisher: row.publisher,
          published_year: row.published_year,
          translator: row.translator,
          donor_name: row.donor_name,
          price: row.price,
          received_by: row.received_by,
          received_month: row.received_month,
          received_year: row.received_year,
          design_illustration: row.design_illustration,
          age_range: row.age_range,
          total_copies: 1,
          content_names: new Set(row.content_names),
          copies: [
            {
              copy_label: row.copy_label,
              copy_number: parseCopyNumber(row.copy_label),
            },
          ],
        };
        bookMap.set(key, draft);
        return;
      }

      existing.total_copies += 1;
      if (row.copy_label || row.copy_label === null) {
        existing.copies.push({
          copy_label: row.copy_label,
          copy_number: parseCopyNumber(row.copy_label),
        });
      }

      row.content_names.forEach((content) =>
        existing.content_names.add(content),
      );

      if (!existing.author && row.author) existing.author = row.author;
      if (!existing.publisher && row.publisher)
        existing.publisher = row.publisher;
      if (!existing.published_year && row.published_year)
        existing.published_year = row.published_year;
      if (!existing.translator && row.translator)
        existing.translator = row.translator;
      if (!existing.donor_name && row.donor_name)
        existing.donor_name = row.donor_name;
      if (existing.price == null && row.price != null)
        existing.price = row.price;
      if (!existing.received_by && row.received_by)
        existing.received_by = row.received_by;
      if (!existing.received_month && row.received_month)
        existing.received_month = row.received_month;
      if (!existing.received_year && row.received_year)
        existing.received_year = row.received_year;
      if (!existing.design_illustration && row.design_illustration)
        existing.design_illustration = row.design_illustration;
      if (!existing.age_range && row.age_range)
        existing.age_range = row.age_range;
    });

    const contentRecords = [...contentNameSet].map((name) => ({
      name,
      description: null,
    }));

    const contents = await Content.bulkCreate(contentRecords, {
      returning: true,
    });
    const contentMap = new Map<string, string>();
    contents.forEach((content) => {
      contentMap.set(content.name, content.id);
    });

    const bookDrafts = [...bookMap.values()];
    const booksToCreate = bookDrafts.map((draft) => ({
      code: draft.code,
      title: draft.title,
      title_norm: normalizeEthiopicEquivalents(draft.title),
      author: draft.author,
      author_norm: normalizeEthiopicEquivalentsNullable(draft.author),
      publisher: draft.publisher,
      published_year: draft.published_year,
      translator: draft.translator,
      donor_name: draft.donor_name,
      price: draft.price,
      received_by: draft.received_by,
      received_month: draft.received_month,
      received_year: draft.received_year,
      design_illustration: draft.design_illustration,
      age_range: draft.age_range,
      total_copies: draft.total_copies,
      section_id: draft.section_id,
    }));

    const createdBooks = await Book.bulkCreate(booksToCreate, {
      returning: true,
    });

    const bookContents: { book_id: string; content_id: string }[] = [];
    const bookCopies: {
      book_id: string;
      copy_label: string | null;
      copy_number: number | null;
    }[] = [];

    createdBooks.forEach((book, index) => {
      const draft = bookDrafts[index];
      if (!draft) return;

      draft.content_names.forEach((contentName) => {
        const contentId = contentMap.get(contentName);
        if (!contentId) return;
        bookContents.push({
          book_id: book.id,
          content_id: contentId,
        });
      });

      draft.copies.forEach((copy) => {
        bookCopies.push({
          book_id: book.id,
          copy_label: copy.copy_label,
          copy_number: copy.copy_number,
        });
      });
    });

    const createBatchSize = 500;
    for (let i = 0; i < bookContents.length; i += createBatchSize) {
      const batch = bookContents.slice(i, i + createBatchSize);
      await BookContent.bulkCreate(batch, { ignoreDuplicates: true });
    }

    for (let i = 0; i < bookCopies.length; i += createBatchSize) {
      const batch = bookCopies.slice(i, i + createBatchSize);
      await BookCopy.bulkCreate(batch, { ignoreDuplicates: true });
    }

    console.log(
      `✅ Seed complete. Sections: ${sections.length}, Contents: ${contents.length}, Books inserted: ${createdBooks.length}`,
    );
  } catch (error) {
    console.error("❌ Failed to seed from Excel:", error);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

seedFromExcel();
