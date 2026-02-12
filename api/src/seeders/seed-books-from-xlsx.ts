import path from "path";
import * as XLSX from "xlsx";

import sequelize from "../shared/sequelize";
import CategoryFactory, { Category } from "../modules/category/category.model";
import BookFactory, { Book } from "../modules/book/book.model";

const EXCEL_PATH = path.resolve(
  "/home/yeab/projects/abuqelemsis/ይዘት.xlsx"
);

type RawRow = {
  category?: string | null;
  title?: string | null;
  author?: string | null;
  code?: string | null;
};

const normalizeString = (value: unknown): string | null => {
  if (value == null) return null;
  const str = String(value).replace(/\s+/g, " ").trim();
  return str.length ? str : null;
};

const normalizeCode = (value: unknown): string | null => {
  if (value == null) return null;
  if (typeof value === "number") {
    const fixed = value.toFixed(10);
    const trimmed = fixed.replace(/0+$/, "").replace(/\.$/, "");
    return trimmed.length ? trimmed : null;
  }
  return normalizeString(value);
};

const hashCategoryCode = (name: string) => {
  let hash = 5381;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash << 5) + hash + name.charCodeAt(i);
  }
  return `CAT-${(hash >>> 0).toString(16).padStart(8, "0")}`;
};

const extractRows = (): RawRow[] => {
  const workbook = XLSX.readFile(EXCEL_PATH, { cellDates: false });
  const rows: RawRow[] = [];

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
    let categoryIdx = -1;
    let titleIdx = -1;
    let authorIdx = -1;
    let codeIdx = -1;

    for (let i = 0; i < Math.min(5, data.length); i += 1) {
      const row = data[i] || [];
      row.forEach((cell, idx) => {
        const value = normalizeString(cell);
        if (!value) return;
        if (value.includes("ይዘቶች")) {
          headerRowIndex = i;
          categoryIdx = idx;
        }
        if (value.includes("ርዕስ")) {
          headerRowIndex = i;
          titleIdx = idx;
        }
        if (value.includes("ደራሲ")) {
          headerRowIndex = i;
          authorIdx = idx;
        }
        if (value.includes("ኮድ")) {
          headerRowIndex = i;
          codeIdx = idx;
        }
      });
    }

    if (headerRowIndex === -1 || titleIdx === -1 || codeIdx === -1) return;

    let currentCategory: string | null = null;

    for (let r = headerRowIndex + 1; r < data.length; r += 1) {
      const row = data[r] || [];
      const category = normalizeString(row[categoryIdx]);
      if (category) currentCategory = category;

      const title = normalizeString(row[titleIdx]);
      const author = normalizeString(row[authorIdx]);
      const code = normalizeCode(row[codeIdx]);

      if (!title && !code) continue;

      rows.push({
        category: currentCategory,
        title,
        author,
        code,
      });
    }
  });

  return rows;
};

async function seedFromExcel() {
  try {
    CategoryFactory(sequelize);
    BookFactory(sequelize);

    await sequelize.authenticate();
    await sequelize.sync();

    const rawRows = extractRows();
    if (!rawRows.length) {
      console.log("No rows found in the Excel file.");
      return;
    }

    await Book.destroy({ where: {}, truncate: true, cascade: true });
    await Category.destroy({ where: {}, truncate: true, cascade: true });

    const categoryNameSet = new Set<string>();
    rawRows.forEach((row) => {
      if (row.category) categoryNameSet.add(row.category);
    });

    const categoryMap = new Map<string, string>();
    for (const name of categoryNameSet) {
      const code = hashCategoryCode(name);
      const [category] = await Category.findOrCreate({
        where: { code },
        defaults: {
          code,
          name,
          description: null,
        },
      });
      categoryMap.set(name, category.id);
    }

    const codeCounts = new Map<string, number>();
    rawRows.forEach((row) => {
      if (!row.code) return;
      const code = row.code as string;
      codeCounts.set(code, (codeCounts.get(code) || 0) + 1);
    });

    const booksToCreate = rawRows
      .filter((row) => row.title && row.code)
      .filter((row, index, arr) => {
        const code = row.code as string;
        return arr.findIndex((r) => r.code === code) === index;
      })
      .map((row) => ({
        title: row.title as string,
        author: row.author || null,
        publisher: null,
        year: null,
        language: null,
        isbn: null,
        accession_number: row.code as string,
        shelf_location: null,
        book_count: codeCounts.get(row.code as string) || 1,
        category_id: row.category ? categoryMap.get(row.category) || null : null,
        subject_id: null,
      }));

    const createBatchSize = 500;
    for (let i = 0; i < booksToCreate.length; i += createBatchSize) {
      const batch = booksToCreate.slice(i, i + createBatchSize);
      await Book.bulkCreate(batch, { ignoreDuplicates: true });
      console.log(`Inserted ${Math.min(i + createBatchSize, booksToCreate.length)} / ${booksToCreate.length}`);
    }

    console.log(
      `✅ Seed complete. Categories: ${categoryMap.size}, Books inserted: ${booksToCreate.length}`
    );
  } catch (error) {
    console.error("❌ Failed to seed from Excel:", error);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

seedFromExcel();
