import type { BookWithRelations } from "../types/entities";

/**
 * Strips leading non-digit prefixes such as "ፍ.", "ሰ.", "መ.", "ጌ..", etc.
 * E.g. "ፍ.0.0001" -> "0.0001", "መ.1.0002" -> "1.0002", "ጌ..4.0072" -> "4.0072"
 */
export const extractCleanCodeNumber = (code?: string | null): string => {
  if (!code) return "";
  const trimmed = String(code).trim();
  const match = trimmed.match(/\d+[\d.]*/);
  return match ? match[0] : trimmed;
};

/**
 * Natural alphabetical / numeric comparator for clean code numbers.
 * Handles "0.0001" < "0.0002" < "0.0010" etc.
 */
export const compareCodeNumbers = (
  aCode?: string | null,
  bCode?: string | null,
): number => {
  const cleanA = extractCleanCodeNumber(aCode);
  const cleanB = extractCleanCodeNumber(bCode);
  const cmp = cleanA.localeCompare(cleanB, undefined, {
    numeric: true,
    sensitivity: "base",
  });
  if (cmp !== 0) return cmp;
  return cleanA.localeCompare(cleanB);
};

/**
 * Extracts numeric section ordering index from sheet_index or section name (e.g. "(0)", "(1)").
 */
export const getSectionIndex = (section?: {
  sheet_index?: number | null;
  name?: string | null;
} | null): number => {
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

/**
 * Formats Author / Translator column
 */
export const formatAuthorTranslator = (
  author?: string | null,
  translator?: string | null,
): string => {
  const cleanAuthor = (author || "").trim();
  const cleanTranslator = (translator || "").trim();
  if (cleanAuthor && cleanTranslator) {
    return `${cleanAuthor} / ${cleanTranslator}`;
  }
  if (cleanAuthor) return cleanAuthor;
  if (cleanTranslator) return cleanTranslator;
  return "-";
};

const escapeHtml = (str?: string | number | null): string => {
  if (str == null) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
};

export interface SectionCatalogGroup {
  sectionId: string;
  sectionName: string;
  sectionIndex: number;
  books: BookWithRelations[];
  totalCopies: number;
}

/**
 * Groups and sorts books by section index (Section 0 first, then Section 1, etc.),
 * and sorts books within each section by code number (number only, omitting prefixes like "ፍ.").
 */
export const groupAndSortBooksForCatalog = (
  books: BookWithRelations[],
): SectionCatalogGroup[] => {
  const map = new Map<string, { section: any; books: BookWithRelations[] }>();

  books.forEach((book) => {
    const section = book.section || {
      id: "unassigned",
      name: "ያልተመደበ (Unassigned)",
      sheet_index: 9999,
    };
    const key = section.id || section.name;
    if (!map.has(key)) {
      map.set(key, { section, books: [] });
    }
    map.get(key)!.books.push(book);
  });

  const groups: SectionCatalogGroup[] = [];

  map.forEach(({ section, books: sectionBooks }) => {
    const sIndex = getSectionIndex(section);
    // Sort books within this section by clean code number
    sectionBooks.sort((a, b) => {
      const codeDiff = compareCodeNumbers(a.code, b.code);
      if (codeDiff !== 0) return codeDiff;
      return (a.title || "").localeCompare(b.title || "");
    });

    const totalCopies = sectionBooks.reduce((sum, b) => {
      const count =
        b.total_copies || (Array.isArray(b.copies) ? b.copies.length : 0) || 1;
      return sum + count;
    }, 0);

    groups.push({
      sectionId: section.id || "unassigned",
      sectionName: section.name || "ያልተመደበ",
      sectionIndex: sIndex,
      books: sectionBooks,
      totalCopies,
    });
  });

  // Sort sections: Section 0 before Section 1, Section 1 before Section 2, etc.
  groups.sort((a, b) => {
    if (a.sectionIndex !== b.sectionIndex) {
      return a.sectionIndex - b.sectionIndex;
    }
    return a.sectionName.localeCompare(b.sectionName);
  });

  return groups;
};

/**
 * Builds the complete printable HTML document with A4 page rules,
 * page breaks between sections, repeated thead table headers,
 * and high-fidelity typography for Amharic.
 */
export const buildCatalogPdfHtml = (
  books: BookWithRelations[],
  title = "የመጻሕፍት ዝርዝር ካታሎግ",
): string => {
  const groups = groupAndSortBooksForCatalog(books);
  const totalBooksCount = books.length;
  const grandTotalCopies = groups.reduce((acc, g) => acc + g.totalCopies, 0);

  const sectionsHtml = groups
    .map((group, groupIdx) => {
      const isLast = groupIdx === groups.length - 1;
      const rowsHtml = group.books
        .map((book, idx) => {
          const itemNo = idx + 1;
          const bookTitle = escapeHtml(book.title || "-");
          const authorTranslator = escapeHtml(
            formatAuthorTranslator(book.author, book.translator),
          );
          const copies =
            book.total_copies ||
            (Array.isArray(book.copies) ? book.copies.length : 0) ||
            1;
          const cleanCode = escapeHtml(extractCleanCodeNumber(book.code));

          return `
            <tr>
              <td class="col-num">${itemNo}</td>
              <td class="col-title">${bookTitle}</td>
              <td class="col-author">${authorTranslator}</td>
              <td class="col-count">${copies}</td>
              <td class="col-code">${cleanCode}</td>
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
                    <span class="section-repeat-title">ክፍል፦ ${escapeHtml(group.sectionName)}</span>
                    <span class="section-repeat-meta">ጠቅላላ መጻሕፍት: <strong>${group.books.length}</strong> | ጠቅላላ ቅጂዎች: <strong>${group.totalCopies}</strong></span>
                  </div>
                </th>
              </tr>
              <tr class="column-header-row">
                <th class="th-num">ተ.ቁ</th>
                <th class="th-title">የመፅሐፉ-ስም</th>
                <th class="th-author">ደራሲ/ተርጓሚ</th>
                <th class="th-count">ብዛት</th>
                <th class="th-code">የኮድ-ቁጥር</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
            <tfoot>
              <tr class="footer-summary-row">
                <td colspan="3" class="summary-label">የክፍሉ ድምር ብዛት:</td>
                <td class="summary-count">${group.totalCopies}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </section>
      `;
    })
    .join("");

  const sectionOptions = groups
    .map(
      (g) =>
        `<option value="section-${g.sectionIndex}">${escapeHtml(g.sectionName)} (${g.books.length})</option>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="am">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)} - Abuqelemsis</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 10mm 10mm 12mm 10mm;
    }

    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      padding: 0;
      background: #e2e8f0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Nyala", "Noto Sans Ethiopic", "Abyssinica SIL", Arial, sans-serif;
      color: #0f172a;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    /* Screen-only top action bar */
    .screen-toolbar {
      position: sticky;
      top: 0;
      z-index: 9999;
      background: #1e293b;
      color: #ffffff;
      padding: 10px 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      font-size: 14px;
    }

    .toolbar-left {
      display: flex;
      align-items: center;
      gap: 16px;
    }

    .toolbar-title {
      font-weight: 700;
      font-size: 16px;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .toolbar-stats {
      font-size: 13px;
      color: #94a3b8;
    }

    .toolbar-right {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 16px;
      border-radius: 6px;
      border: none;
      cursor: pointer;
      font-weight: 600;
      font-size: 13px;
      transition: all 0.15s ease-in-out;
      font-family: inherit;
    }

    .btn-primary {
      background: #2563eb;
      color: #ffffff;
    }

    .btn-primary:hover {
      background: #1d4ed8;
    }

    .btn-secondary {
      background: #334155;
      color: #f1f5f9;
    }

    .btn-secondary:hover {
      background: #475569;
    }

    .section-select {
      background: #334155;
      color: #ffffff;
      border: 1px solid #475569;
      padding: 6px 10px;
      border-radius: 6px;
      font-size: 13px;
      font-family: inherit;
      outline: none;
    }

    /* Document container */
    .document-wrapper {
      max-width: 210mm;
      margin: 20px auto;
      background: #ffffff;
      padding: 12mm 12mm;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
      min-height: 297mm;
    }

    /* Document Header */
    .doc-header {
      border-bottom: 2px solid #0f172a;
      padding-bottom: 12px;
      margin-bottom: 18px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }

    .doc-header h1 {
      margin: 0 0 4px 0;
      font-size: 20px;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.3px;
    }

    .doc-header p {
      margin: 0;
      font-size: 13px;
      color: #475569;
    }

    .doc-meta {
      text-align: right;
      font-size: 11px;
      color: #64748b;
      line-height: 1.4;
    }

    /* Section block */
    .pdf-section {
      margin-bottom: 24px;
      /* Page break between sections! */
      page-break-after: always;
      break-after: page;
    }

    .pdf-section.last-section {
      page-break-after: auto;
      break-after: auto;
      margin-bottom: 0;
    }

    .section-repeat-row {
      page-break-inside: avoid !important;
      break-inside: avoid !important;
    }

    .section-repeat-th {
      background: #f1f5f9 !important;
      color: #0f172a !important;
      border: 1.5px solid #64748b !important;
      border-bottom: 2px solid #0284c7 !important;
      padding: 8px 10px !important;
      text-align: left;
    }

    .section-repeat-content {
      display: flex;
      justify-content: space-between;
      align-items: center;
      width: 100%;
    }

    .section-repeat-title {
      font-size: 14px;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.2px;
    }

    .section-repeat-meta {
      font-size: 11px;
      font-weight: 600;
      color: #334155;
      background: #ffffff;
      padding: 2px 8px;
      border-radius: 4px;
      border: 1px solid #cbd5e1;
    }

    /* Table styling */
    .catalog-table {
      width: 100%;
      border-collapse: collapse;
      page-break-inside: auto;
      font-size: 11px;
      line-height: 1.35;
    }

    .catalog-table thead {
      display: table-header-group; /* Repeat on every page */
    }

    .catalog-table tr {
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .catalog-table th {
      background: #f8fafc;
      color: #1e293b;
      font-weight: 700;
      border: 1px solid #94a3b8;
      padding: 6px 8px;
      text-align: left;
    }

    .catalog-table td {
      border: 1px solid #cbd5e1;
      padding: 5px 8px;
      vertical-align: middle;
      color: #1e293b;
    }

    .catalog-table tbody tr:nth-child(even) {
      background-color: #f8fafc;
    }

    /* Columns width and alignment */
    .th-num, .col-num {
      width: 5%;
      text-align: center;
      font-weight: 600;
      color: #64748b;
    }

    .th-title, .col-title {
      width: 44%;
      text-align: left;
      font-weight: 500;
    }

    .th-author, .col-author {
      width: 30%;
      text-align: left;
      color: #334155;
    }

    .th-count, .col-count {
      width: 8%;
      text-align: center;
      font-weight: 600;
    }

    .th-code, .col-code {
      width: 13%;
      text-align: center;
      font-family: "Consolas", "Courier New", monospace;
      font-weight: 700;
      letter-spacing: 0.3px;
      color: #0369a1;
    }

    .footer-summary-row {
      background: #f1f5f9;
      font-weight: 700;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .footer-summary-row td {
      border-top: 2px solid #64748b;
      padding: 6px 8px;
    }

    .summary-label {
      text-align: right;
      color: #334155;
    }

    .summary-count {
      text-align: center;
      color: #0f172a;
    }

    /* Print media query */
    @media print {
      body {
        background: #ffffff !important;
      }

      .no-print, .screen-toolbar {
        display: none !important;
      }

      .document-wrapper {
        max-width: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
        box-shadow: none !important;
      }

      .pdf-section {
        page-break-after: always !important;
        break-after: page !important;
      }

      .pdf-section.last-section {
        page-break-after: auto !important;
        break-after: auto !important;
      }

      .section-repeat-row {
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }

      .section-repeat-th {
        background: #f1f5f9 !important;
        border: 1.5px solid #64748b !important;
        border-bottom: 2px solid #0284c7 !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }

      .section-repeat-title {
        color: #0f172a !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }

      .section-repeat-meta {
        background: #ffffff !important;
        color: #334155 !important;
        border: 1px solid #cbd5e1 !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }

      .catalog-table th {
        background: #f1f5f9 !important;
        border-color: #64748b !important;
      }

      .catalog-table td {
        border-color: #94a3b8 !important;
      }
    }
  </style>
</head>
<body>
  <!-- Interactive preview toolbar -->
  <div class="screen-toolbar no-print">
    <div class="toolbar-left">
      <div class="toolbar-title">
        <span>📄</span>
        <span>የመጻሕፍት ካታሎግ ፒዲኤፍ (PDF Export)</span>
      </div>
      <div class="toolbar-stats">
        ጠቅላላ ክፍሎች: <strong>${groups.length}</strong> | ጠቅላላ መጻሕፍት: <strong>${totalBooksCount}</strong> | ጠቅላላ ቅጂዎች: <strong>${grandTotalCopies}</strong>
      </div>
    </div>
    <div class="toolbar-right">
      <select class="section-select" onchange="jumpToSection(this.value)">
        <option value="">-- ወደ ክፍል ዝለል (Jump to Section) --</option>
        ${sectionOptions}
      </select>
      <button class="btn btn-primary" onclick="window.print()">
        <span>🖨️</span>
        <span>አስቀምጥ እንደ ፒዲኤፍ / እትም (Save as PDF)</span>
      </button>
      <button class="btn btn-secondary" onclick="window.close()">
        <span>✕</span>
        <span>ዝጋ</span>
      </button>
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
    function jumpToSection(sectionId) {
      if (!sectionId) return;
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }

    // Auto-trigger browser print dialog on load
    window.addEventListener('DOMContentLoaded', function () {
      setTimeout(function () {
        window.focus();
        window.print();
      }, 350);
    });
  </script>
</body>
</html>`;
};

/**
 * Handles opening the print preview window with the generated catalog HTML.
 */
export const openCatalogPdfPreview = (
  books: BookWithRelations[],
  preOpenedWindow?: Window | null,
): boolean => {
  let targetWindow = preOpenedWindow;
  if (!targetWindow || targetWindow.closed) {
    targetWindow = window.open("", "_blank");
  }

  if (!targetWindow) {
    return false;
  }

  const html = buildCatalogPdfHtml(books);
  targetWindow.document.open();
  targetWindow.document.write(html);
  targetWindow.document.close();

  return true;
};

