import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import dayjs from "dayjs";
import moment from "moment";
import DualDatePicker from "../components/DualDatePicker";
import {
  Table,
  Button,
  Card,
  Empty,
  Modal,
  Form,
  Input,
  Select,
  message,
  InputNumber,
  MenuProps,
  Dropdown,
  Divider,
  Radio,
  Space,
  Statistic,
  Tag,
  Tooltip,
  Pagination,
} from "antd";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SearchOutlined,
  MoreOutlined,
  DownloadOutlined,
  FilePdfOutlined,
  UploadOutlined,
  PrinterOutlined,
  MinusCircleOutlined,
  BookOutlined,
  FilterOutlined,
  ReloadOutlined,
  TagsOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import type {
  SorterResult,
  TablePaginationConfig,
} from "antd/es/table/interface";
import { apiService } from "../services/api.service";
import { openCatalogPdfPreview } from "../utils/bookCatalogPdf";
import type {
  BookCopy,
  BookWithRelations,
  Content,
  Section,
} from "../types/entities";
import type { Database } from "../types/database";
import { authService } from "../services/auth.service";
import { useAppSettings } from "../contexts/AppSettingsContext";

type PrintTemplateType = "CARD" | "POCKET" | "TAG";
type PrintScope = "CURRENT_PAGE" | "ALL_FILTERED" | "SELECTED_BOOKS";
type PrintMode = "ALL_COPIES" | "SELECTED_COPIES";

type PrintableBookCopy = BookCopy & {
  book?: {
    id: string;
    code: string;
    title: string;
    author?: string | null;
    publisher?: string | null;
  } | null;
};

type PrintSourceBook =
  | Pick<BookWithRelations, "id" | "code" | "title" | "author" | "publisher">
  | BookWithRelations;

type PrintItem = {
  book: PrintSourceBook;
  copy?: PrintableBookCopy;
  copyLabel: string;
};

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const safeText = (value: unknown) => {
  if (value === null || value === undefined) return "";
  return escapeHtml(String(value));
};

const chunkItems = <T,>(items: T[], size: number): T[][] => {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
};

const toPrintItems = (books: BookWithRelations[]): PrintItem[] => {
  return books.flatMap((book) => {
    if (!book.copies || !book.copies.length) {
      return [];
    }

    return book.copies.map((copy) => ({
      book,
      copy,
      copyLabel:
        copy.copy_label ||
        (copy.copy_number != null ? `Copy ${copy.copy_number}` : "Copy"),
    }));
  });
};

const renderCard = (item: PrintItem) => {
  return `
    <article class="slot card">
      <div class="row"><span>ኮድ:</span><strong>${safeText(item.book.code)}</strong></div>
      <div class="row"><span>ስም:</span><strong>${safeText(item.book.title)}</strong></div>
      <div class="row"><span>ደራሲ:</span><strong>${safeText(item.book.author || "-")}</strong></div>
      <div class="row"><span>አሳታሚ:</span><strong>${safeText(item.book.publisher || "-")}</strong></div>
      <div class="row"><span>የታተመበት ዓመት:</span><strong>${safeText(item.copy?.published_year || "-")}</strong></div>
      <div class="row"><span>ቅጂ:</span><strong>${safeText(item.copyLabel)}</strong></div>
    </article>
  `;
};

const renderPocket = (item: PrintItem) => {
  return `
    <article class="slot pocket">
      <div class="row"><span>ኮድ:</span><strong>${safeText(item.book.code)}</strong></div>
      <div class="row"><span>ስም:</span><strong>${safeText(item.book.title)}</strong></div>
      <div class="row"><span>ደራሲ:</span><strong>${safeText(item.book.author || "-")}</strong></div>
      <div class="row"><span>አሳታሚ:</span><strong>${safeText(item.book.publisher || "-")}</strong></div>
      <div class="row"><span>የታተመበት ዓመት:</span><strong>${safeText(item.copy?.published_year || "-")}</strong></div>
      <div class="row"><span>ቅጂ:</span><strong>${safeText(item.copyLabel)}</strong></div>
    </article>
  `;
};

const renderTag = (item: PrintItem) => {
  return `<div class="tag">
      <strong>${safeText(item.book.code)}</strong>
    </div>`
}

const buildPrintableHtml = (
  items: PrintItem[],
  templateType: PrintTemplateType,
) => {
  const perPage = templateType === "CARD" ? 9 : templateType === "POCKET" ? 2: 125;
  const pages = chunkItems(items, perPage);
  const gridOrTag = templateType === "POCKET" ? "pocket-grid": "tag-grid";
  const pageClass = templateType === "CARD" ? "card-grid" :  gridOrTag;
  const renderer = templateType === "CARD" ? renderCard : templateType === "POCKET" ? renderPocket : renderTag;

  const pageHtml = pages
    .map(
      (pageItems) => `
      <section class="page">
        <div class="${pageClass === "tag-grid" ? "" : "grid"} ${pageClass}">
          ${pageItems.map(renderer).join("")}
        </div>
      </section>`,
    )
    .join("");

  return `
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>የመጽሐፍ ካርድ እና ፖኬት ህትመት</title>
        <style>
          @page { size: A4 portrait; margin: 0;  }
          * { box-sizing: border-box; }
          body {
            margin: 0;
            background: #f1f5f9;
            font-family: Arial, sans-serif;
          }
          .page {
            width: 210mm;
            height: 297mm;
            padding: 8mm;
            margin: 0 auto;
            background: #ffffff;
            page-break-after: always; 
          }
          .page:last-child { page-break-after: auto; }
          .grid {
            width: 100%;
            height: 100%;
            display: grid;
            gap: 6mm;
          }
          .card-grid {
            grid-template-columns: repeat(3, 1fr);
            grid-template-rows: repeat(3, 1fr);
          }
          .pocket-grid {
            grid-template-columns: repeat(2, 1fr);
            grid-template-rows: auto;
            align-content: start;
            height: auto;
          }
          .tag-grid {
            display: grid;
            grid-template-columns: repeat(5, 1fr);
            grid-template-rows: repeat(25, 1fr);
            gap: 2mm;
            width: 100%
            height: 100%;
          }
          .slot {
            border: 1px solid #111827;
            padding: 4mm;
            overflow: hidden;
            display: flex;
            flex-direction: column;
            gap: 2mm;
          }
          .card {
            border-width: 0.35mm;
            padding: 1.8mm 2mm;
            justify-content: center;
            align-items: center;
            text-align: center;
            gap: 1.1mm;
          }
          .card .row {
            justify-content: center;
            align-items: center;
            font-size: 10px;
            line-height: 1.15;
            gap: 1.2mm;
            width: 100%;
          }
          .card .row span {
            min-width: auto;
            font-weight: 700;
            color: #111827;
          }
          .card .row strong {
            font-weight: 500;
          }
          .tag {
            padding: 4px;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 2mm;
            font-size: 9pt;
            text-align: center;
            overlfow: hidden;
            overflow-wrap: anywhere;
            border: 1px solid #ccc;
            text-align: center;
          }
          .pocket {
            border-width: 0.35mm;
            padding: 2.4mm 3mm;
            justify-content: flex-start;
            align-items: center;
            text-align: center;
            gap: 2mm;
          }
          .pocket .row {
            justify-content: center;
            align-items: center;
            width: 100%;
            font-size: 11px;
          }
          .pocket .row span {
            min-width: auto;
            font-weight: 700;
            color: #111827;
          }
          .pocket .row strong {
            font-weight: 500;
          }
          .row {
            display: flex;
            align-items: baseline;
            gap: 2mm;
            font-size: 11px;
          }
          .row span {
            min-width: 18mm;
            color: #374151;
          }
          .row strong {
            font-weight: 600;
            color: #111827;
          }
          @media print {
            body { background: #ffffff; }
          }
        </style>
      </head>
      <body>${pageHtml}</body>
    </html>
  `;
};

export const Books = () => {
  const { t } = useAppSettings();
  const [books, setBooks] = useState<BookWithRelations[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [contents, setContents] = useState<Content[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingBook, setEditingBook] = useState<BookWithRelations | null>(
    null,
  );
  const [searchText, setSearchText] = useState("");
  const [sectionFilter, setSectionFilter] = useState<string | undefined>(
    undefined,
  );
  const [contentFilter, setContentFilter] = useState<string | undefined>(
    undefined,
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [sortBy, setSortBy] = useState<string>("code");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [exportingMainData, setExportingMainData] = useState(false);
  const [exportingPdfData, setExportingPdfData] = useState(false);
  const [importingMainData, setImportingMainData] = useState(false);
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [printingMaterials, setPrintingMaterials] = useState(false);
  const [printTemplateType, setPrintTemplateType] =
    useState<PrintTemplateType>("CARD");
  const [printScope, setPrintScope] = useState<PrintScope>("SELECTED_BOOKS");
  const [printMode, setPrintMode] = useState<PrintMode>("ALL_COPIES");
  const [printSectionId, setPrintSectionId] = useState<string | undefined>(
    undefined,
  );
  const [selectablePrintBooks, setSelectablePrintBooks] = useState<
    BookWithRelations[]
  >([]);
  const [selectablePrintCopies, setSelectablePrintCopies] = useState<
    PrintableBookCopy[]
  >([]);
  const [selectedPrintBookIds, setSelectedPrintBookIds] = useState<string[]>(
    [],
  );
  const [selectedPrintBooksById, setSelectedPrintBooksById] = useState<
    Record<string, BookWithRelations>
  >({});
  const [selectedPrintCopyIds, setSelectedPrintCopyIds] = useState<string[]>(
    [],
  );
  const [selectedPrintCopiesById, setSelectedPrintCopiesById] = useState<
    Record<string, PrintableBookCopy>
  >({});
  const [loadingSelectablePrintBooks, setLoadingSelectablePrintBooks] =
    useState(false);
  const [loadingNextCode, setLoadingNextCode] = useState(false);
  const importFileInputRef = useRef<HTMLInputElement>(null);
  const [form] = Form.useForm();
  const acquisitionEntries = Form.useWatch("acquisition_entries", form) as
    | Array<{
        donor_name?: string | null;
        price?: number | null;
        received_by?: string | null;
        published_year?: string | null;
      }>
    | undefined;
  const currentUser = authService.getCurrentUser();
  const isLibrarian = currentUser?.role === "LIBRARIAN";
  const computedCopies = Math.max(1, acquisitionEntries?.length || 0);

  useEffect(() => {
    loadLookups();
  }, []);

  useEffect(() => {
    loadData();
  }, [
    page,
    pageSize,
    searchText,
    sectionFilter,
    contentFilter,
    sortBy,
    sortOrder,
  ]);

  const loadLookups = async () => {
    try {
      const [sectionsData, contentsData] = await Promise.all([
        apiService.getSections(),
        apiService.getContents(),
      ]);
      setSections(sectionsData);
      setContents(contentsData);
    } catch {
      message.error(t("failedLoadLookups"));
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const result = await apiService.getBooksPaged(page, pageSize, {
        search: searchText || undefined,
        section_id: sectionFilter || undefined,
        content_id: contentFilter || undefined,
        sort_by: sortBy,
        sort_order: sortOrder,
      });
      setBooks(result.data);
      setTotal(result.pagination.total);
    } catch {
      message.error(t("failedLoadBooks"));
    } finally {
      setLoading(false);
    }
  };

  const handleLoadSelectablePrintBooks = async (sectionId?: string) => {
    if (!sectionId) {
      setSelectablePrintBooks([]);
      setSelectablePrintCopies([]);
      return;
    }

    setLoadingSelectablePrintBooks(true);
    try {
      const result = await apiService.getBooks({
        section_id: sectionId,
        sort_by: "code",
        sort_order: "asc",
        include_copies: "true",
      });

      setSelectablePrintBooks(result);
      setSelectedPrintBooksById((previous) => {
        const next = { ...previous };
        result.forEach((book) => {
          next[book.id] = book;
        });
        return next;
      });

      const copies = result.flatMap((book) =>
        (book.copies || []).map((copy) => ({
          ...copy,
          book: {
            id: book.id,
            code: book.code,
            title: book.title,
            author: book.author,
            publisher: book.publisher,
          },
        })),
      );
      setSelectablePrintCopies(copies);
      setSelectedPrintCopiesById((previous) => {
        const next = { ...previous };
        copies.forEach((copy) => {
          next[copy.id] = copy;
        });
        return next;
      });
    } catch {
      message.error(t("printFailedLoadOptions"));
    } finally {
      setLoadingSelectablePrintBooks(false);
    }
  };

  const selectablePrintBookOptions = useMemo(() => {
    const optionMap = new Map<string, BookWithRelations>();
    selectablePrintBooks.forEach((book) => optionMap.set(book.id, book));
    selectedPrintBookIds.forEach((id) => {
      const selectedBook = selectedPrintBooksById[id];
      if (selectedBook) {
        optionMap.set(id, selectedBook);
      }
    });

    return Array.from(optionMap.values()).map((book) => ({
      value: book.id,
      label: `${book.code} - ${book.title}${book.author ? ` (${book.author})` : ""}`,
    }));
  }, [selectablePrintBooks, selectedPrintBookIds, selectedPrintBooksById]);

  const selectablePrintCopyOptions = useMemo(() => {
    const optionMap = new Map<string, PrintableBookCopy>();
    selectablePrintCopies.forEach((copy) => optionMap.set(copy.id, copy));
    selectedPrintCopyIds.forEach((id) => {
      const selectedCopy = selectedPrintCopiesById[id];
      if (selectedCopy) {
        optionMap.set(id, selectedCopy);
      }
    });

    return Array.from(optionMap.values()).map((copy) => ({
      value: copy.id,
      label: `${copy.book?.code || "-"} - ${copy.book?.title || "-"}${copy.copy_label ? ` (${copy.copy_label})` : ""}`,
    }));
  }, [selectablePrintCopies, selectedPrintCopyIds, selectedPrintCopiesById]);

  const generateNextCode = async (sectionId: string) => {
    setLoadingNextCode(true);
    try {
      const books = await apiService.getBooks({
        section_id: sectionId,
        sort_by: "code",
        sort_order: "desc",
      });
      if (!books.length) return;
      const lastCode = books[0].code;
      // Parse the last numeric segment and increment it
      const match = lastCode.match(/^(.*?)(\d+)(\D*)$/);
      if (!match) return;
      const [, prefix, numStr, suffix] = match;
      const next = String(Number(numStr) + 1).padStart(numStr.length, "0");
      form.setFieldValue("code", `${prefix}${next}${suffix}`);
    } catch {
      // silently ignore — user can type manually
    } finally {
      setLoadingNextCode(false);
    }
  };

  const handleAdd = () => {
    setEditingBook(null);
    form.resetFields();
    form.setFieldsValue({
      acquisition_entries: [
        {
          received_date: dayjs(),
        },
      ],
    });
    setModalVisible(true);
  };

  const handleEdit = (record: BookWithRelations) => {
    const fromEntries = Array.isArray(record.acquisition_entries)
      ? (record.acquisition_entries as Array<Record<string, unknown>>).map(
          (entry) => ({
            donor_name: entry?.donor_name ? String(entry.donor_name) : null,
            price:
              entry?.price === null || entry?.price === undefined
                ? null
                : Number(entry.price),
            received_by: entry?.received_by ? String(entry.received_by) : null,
            received_date: entry?.received_date
              ? dayjs(String(entry.received_date))
              : null,
            published_year: entry?.published_year
              ? String(entry.published_year)
              : null,
          }),
        )
      : [];

    const fallbackEntry =
      record.donor_name || record.price !== null || record.received_by
        ? [
            {
              donor_name: record.donor_name,
              price:
                record.price !== null && record.price !== undefined
                  ? Number(record.price)
                  : null,
              received_by: record.received_by,
            },
          ]
        : [];

    setEditingBook(record);
    form.setFieldsValue({
      ...record,
      section_id: record.section_id,
      content_ids: record.contents?.map((content) => content.id) || [],
      acquisition_entries:
        fromEntries.length || fallbackEntry.length
          ? fromEntries.length
            ? fromEntries
            : fallbackEntry
          : [{}],
    });
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await apiService.deleteBook(id);
      message.success(t("bookDeleted"));
      loadData();
    } catch {
      message.error(t("failedDeleteBook"));
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const acquisition = Array.isArray(values.acquisition_entries)
        ? values.acquisition_entries.map((entry: any) => ({
            donor_name: entry?.donor_name || null,
            price: entry?.price ?? null,
            received_by: entry?.received_by || null,
            received_date: entry?.received_date
              ? dayjs(entry.received_date).format("YYYY-MM-DD")
              : null,
            published_year: entry?.published_year || null,
          }))
        : [];
      const firstEntry = acquisition[0] || {};

      const bookData: Database["public"]["Tables"]["books"]["Insert"] & {
        content_ids?: string[];
      } = {
        code: values.code,
        title: values.title,
        author: values.author || null,
        publisher: values.publisher || null,
        translator: values.translator || null,
        donor_name: firstEntry.donor_name ?? null,
        price: firstEntry.price ?? null,
        received_by: firstEntry.received_by ?? null,
        acquisition_entries: acquisition,
        design_illustration: values.design_illustration || null,
        age_range: values.age_range || null,
        section_id: values.section_id,
        content_ids: values.content_ids || [],
      };

      if (editingBook) {
        await apiService.updateBook(editingBook.id, bookData);
        message.success(t("bookUpdated"));
      } else {
        await apiService.createBook(bookData);
        message.success(t("bookCreated"));
      }
      setModalVisible(false);
      loadData();
    } catch {
      message.error(t("failedSaveBook"));
    }
  };

  const handleTableChange = (
    pagination: TablePaginationConfig,
    _filters: Record<string, unknown>,
    sorter: SorterResult<BookWithRelations> | SorterResult<BookWithRelations>[],
  ) => {
    const current = pagination.current || 1;
    const size = pagination.pageSize || 10;
    setPage(current);
    setPageSize(size);

    const currentSorter = Array.isArray(sorter) ? sorter[0] : sorter;
    if (currentSorter?.order) {
      const rawField = String(
        currentSorter.columnKey || currentSorter.field || "",
      );
      const mappedField =
        rawField === "section_name"
          ? "section"
          : rawField === "totalCopiesColumn"
            ? "total_copies"
            : rawField;

      setSortBy(mappedField);
      setSortOrder(currentSorter.order === "descend" ? "desc" : "asc");
    } else {
      setSortBy("code");
      setSortOrder("asc");
    }
  };

  const handleExportMainData = async () => {
    setExportingMainData(true);
    try {
      await apiService.exportBooksMainData();
      message.success(t("exportStarted"));
    } catch {
      message.error(t("exportFailed"));
    } finally {
      setExportingMainData(false);
    }
  };

  const handleExportPdfData = async () => {
    const printWindow = window.open("", "_blank");
    if (printWindow) {
      printWindow.document.write(
        "<!DOCTYPE html><html><head><meta charset='utf-8'><title>PDF Catalog Loading...</title><style>body{margin:0;display:flex;align-items:center;justify-content:center;height:100vh;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f8fafc;color:#334155}.card{background:#ffffff;padding:24px 32px;border-radius:12px;box-shadow:0 4px 16px rgba(0,0,0,0.08);text-align:center}.spinner{width:36px;height:36px;border:3px solid #cbd5e1;border-top-color:#2563eb;border-radius:50%;animation:spin 0.8s linear infinite;margin:0 auto 16px}@keyframes spin{to{transform:rotate(360deg)}}</style></head><body><div class='card'><div class='spinner'></div><h3>የመጻሕፍት ካታሎግ ፒዲኤፍ እየተዘጋጀ ነው...</h3><p style='font-size:13px;color:#64748b'>እባክዎ ትንሽ ይጠብቁ (Preparing catalog data, please wait)</p></div></body></html>",
      );
      printWindow.document.close();
    }

    setExportingPdfData(true);
    try {
      const allBooks = await apiService.getBooks({
        include_copies: "true",
      });

      if (!allBooks || !allBooks.length) {
        if (printWindow && !printWindow.closed) printWindow.close();
        message.warning(t("noBooksFound") || "No books found to export");
        return;
      }

      const opened = openCatalogPdfPreview(allBooks, printWindow);
      if (!opened && (!printWindow || printWindow.closed)) {
        message.error(t("printPopupBlocked"));
        return;
      }
      message.success(t("exportPdfStarted"));
    } catch {
      if (printWindow && !printWindow.closed) printWindow.close();
      message.error(t("exportPdfFailed"));
    } finally {
      setExportingPdfData(false);
    }
  };

  const handleImportMainData = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setImportingMainData(true);
    try {
      await apiService.importBooksMainData(file);
      message.success(t("importMainDataSuccess"));
      await Promise.all([loadLookups(), loadData()]);
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : t("importMainDataFailed"),
      );
    } finally {
      setImportingMainData(false);
      event.target.value = "";
    }
  };

  const handlePrintMaterials = async () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      message.error(t("printPopupBlocked"));
      return;
    }

    setPrintingMaterials(true);
    try {
      let sourceBooks: BookWithRelations[] = [];
      if (printScope === "CURRENT_PAGE") {
        const result = await apiService.getBooksPaged(page, pageSize, {
          search: searchText || undefined,
          section_id: sectionFilter || undefined,
          content_id: contentFilter || undefined,
          sort_by: sortBy,
          sort_order: sortOrder,
          include_copies: "true",
        });
        sourceBooks = result.data;
      } else if (printScope === "SELECTED_BOOKS") {
        if (printMode === "SELECTED_COPIES") {
          if (!selectedPrintCopyIds.length) {
            printWindow.close();
            message.warning(t("selectBookCopyTitle"));
            return;
          }

          const selectedCopies = selectedPrintCopyIds
            .map((id) => selectedPrintCopiesById[id])
            .filter((copy): copy is PrintableBookCopy => Boolean(copy));

          const printItems = selectedCopies.map((copy) => ({
            book: {
              id: copy.book?.id || "",
              code: copy.book?.code || "",
              title: copy.book?.title || "",
              author: copy.book?.author || null,
              publisher: copy.book?.publisher || null,
            } as PrintSourceBook,
            copy,
            copyLabel:
              copy.copy_label ||
              (copy.copy_number != null ? `Copy ${copy.copy_number}` : "Copy"),
          }));

          if (!printItems.length) {
            printWindow.close();
            message.warning(t("printNoBooks"));
            return;
          }

          const html = buildPrintableHtml(printItems, printTemplateType);
          printWindow.document.open();
          printWindow.document.write(html);
          printWindow.document.close();
          setPrintModalOpen(false);
          window.setTimeout(() => {
            printWindow.focus();
            printWindow.print();
          }, 250);
          return;
        }

        if (!selectedPrintBookIds.length) {
          printWindow.close();
          message.warning(t("printSelectedBooksRequired"));
          return;
        }

        sourceBooks = selectedPrintBookIds
          .map((id) => selectedPrintBooksById[id])
          .filter((book): book is BookWithRelations => Boolean(book));
      } else {
        sourceBooks = await apiService.getBooks({
          search: searchText || undefined,
          section_id: sectionFilter || undefined,
          content_id: contentFilter || undefined,
          sort_by: sortBy,
          sort_order: sortOrder,
          include_copies: "true",
        });
      }

      const printItems = toPrintItems(sourceBooks);
      if (!printItems.length) {
        printWindow.close();
        message.warning(t("printNoBooks"));
        return;
      }

      const html = buildPrintableHtml(printItems, printTemplateType);
      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();
      setPrintModalOpen(false);

      window.setTimeout(() => {
        printWindow.focus();
        printWindow.print();
      }, 250);
    } catch {
      printWindow.close();
      message.error(t("printFailed"));
    } finally {
      setPrintingMaterials(false);
    }
  };

  const sectionMap = useMemo(() => {
    const map = new Map<string, Section>();
    sections.forEach((section) => map.set(section.id, section));
    return map;
  }, [sections]);

  const booksSummary = useMemo(() => {
    const visibleCopies = books.reduce(
      (sum, book) => sum + Number(book.total_copies || 0),
      0,
    );
    const availableNow = books.reduce(
      (sum, book) => sum + Number(book.availability?.available_now || 0),
      0,
    );
    const flaggedCopies = books.reduce(
      (sum, book) =>
        sum +
        Number(book.availability?.borrowed_copies || 0) +
        Number(book.availability?.on_hold_copies || 0) +
        Number(book.availability?.unresolved_incidents || 0),
      0,
    );

    return {
      visibleBooks: books.length,
      visibleCopies,
      availableNow,
      flaggedCopies,
    };
  }, [books]);

  const columns: ColumnsType<BookWithRelations> = [
    {
      title: t("code"),
      dataIndex: "code",
      key: "code",
      sorter: true,
      sortOrder:
        sortBy === "code"
          ? sortOrder === "desc"
            ? "descend"
            : "ascend"
          : null,
      width: 140,
      render: (value) => <Tag color="green">{value}</Tag>,
    },
    {
      title: t("title"),
      dataIndex: "title",
      key: "title",
      sorter: true,
      sortOrder:
        sortBy === "title"
          ? sortOrder === "desc"
            ? "descend"
            : "ascend"
          : null,
      width: 260,
      render: (value, record) => (
        <div className="flex min-w-[240px] flex-col">
          <span className="font-medium">{value}</span>
          {record.author && (
            <span className="text-xs text-slate-500">{record.author}</span>
          )}
        </div>
      ),
    },
    {
      title: t("section"),
      dataIndex: "section_name",
      key: "section",
      sorter: true,
      sortOrder:
        sortBy === "section"
          ? sortOrder === "desc"
            ? "descend"
            : "ascend"
          : null,
      render: (_, record) =>
        record.section?.name || sectionMap.get(record.section_id)?.name ? (
          <Tag color="cyan">
            {record.section?.name || sectionMap.get(record.section_id)?.name}
          </Tag>
        ) : (
          "-"
        ),
      width: 220,
    },
    {
      title: t("contents"),
      key: "contents",
      render: (_, record) =>
        record.contents && record.contents.length ? (
          <div className="flex flex-wrap gap-1">
            {record.contents.slice(0, 3).map((item) => (
              <Tag key={item.id} icon={<TagsOutlined />}>
                {item.name}
              </Tag>
            ))}
            {record.contents.length > 3 && (
              <Tooltip
                title={record.contents
                  .slice(3)
                  .map((item) => item.name)
                  .join(", ")}
              >
                <Tag>+{record.contents.length - 3}</Tag>
              </Tooltip>
            )}
          </div>
        ) : (
          "-"
        ),
      width: 280,
    },
    {
      title: t("author"),
      dataIndex: "author",
      key: "author",
      sorter: true,
      sortOrder:
        sortBy === "author"
          ? sortOrder === "desc"
            ? "descend"
            : "ascend"
          : null,
      width: 200,
    },
    {
      title: t("totalCopiesColumn"),
      dataIndex: "total_copies",
      key: "total_copies",
      sorter: true,
      sortOrder:
        sortBy === "total_copies"
          ? sortOrder === "desc"
            ? "descend"
            : "ascend"
          : null,
      width: 120,
    },
    {
      title: t("availabilityTitle"),
      key: "availability",
      width: 340,
      render: (_: unknown, record: BookWithRelations) => {
        const availability = record.availability;
        if (!availability) return "-";

        const tags = [
          <Tag key="available" color="green">
            {t("availableNowShort")}: {availability.available_now}
          </Tag>,
        ];

        if (availability.borrowed_copies > 0) {
          tags.push(
            <Tag key="borrowed" color="orange">
              {t("borrowedShort")}: {availability.borrowed_copies}
            </Tag>,
          );
        }
        if (availability.on_hold_copies > 0) {
          tags.push(
            <Tag key="hold" color="red">
              {t("onHoldShort")}: {availability.on_hold_copies}
            </Tag>,
          );
        }
        if (availability.unresolved_incidents > 0) {
          tags.push(
            <Tag key="incidents" color="red">
              {t("unresolvedIncidentsShort")}:{" "}
              {availability.unresolved_incidents}
            </Tag>,
          );
        }
        if (availability.damaged_copies > 0) {
          tags.push(
            <Tag key="damaged" color="volcano">
              {t("damagedShort")}: {availability.damaged_copies}
            </Tag>,
          );
        }
        if (availability.missing_copies > 0) {
          tags.push(
            <Tag key="missing" color="magenta">
              {t("missingShort")}: {availability.missing_copies}
            </Tag>,
          );
        }

        return <div className="flex flex-wrap gap-1">{tags}</div>;
      },
    },
    ...(!isLibrarian
      ? [
          {
            title: t("actions"),
            key: "actions",
            fixed: "right" as const,
            width: 80,
            render: (_: unknown, record: BookWithRelations) => {
              const items: MenuProps["items"] = [
                {
                  key: "edit",
                  label: t("edit"),
                  icon: <EditOutlined />,
                  onClick: () => handleEdit(record),
                },
                {
                  key: "delete",
                  label: t("delete"),
                  icon: <DeleteOutlined />,
                  danger: true,
                  onClick: () => {
                    Modal.confirm({
                      title: t("deleteBookConfirm"),
                      okText: t("yes"),
                      okType: "danger",
                      cancelText: t("no"),
                      onOk: () => handleDelete(record.id),
                    });
                  },
                },
              ];

              return (
                <Dropdown
                  menu={{ items }}
                  trigger={["click"]}
                  placement="bottomRight"
                >
                  <Button
                    type="text"
                    icon={<MoreOutlined style={{ fontSize: "18px" }} />}
                  />
                </Dropdown>
              );
            },
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      <input
        ref={importFileInputRef}
        type="file"
        accept=".xlsx,.xls"
        style={{ display: "none" }}
        onChange={handleImportMainData}
      />

      <div className="overflow-hidden rounded-3xl border border-emerald-100 bg-gradient-to-br from-slate-950 via-emerald-950 to-teal-800 p-4 sm:p-6 text-white shadow-sm">
        <div className="flex flex-col gap-3 sm:gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-2 sm:mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-2.5 py-0.5 sm:px-3 sm:py-1 text-xs sm:text-sm text-emerald-50 ring-1 ring-white/15">
              <BookOutlined />
              {t("catalogInventory")}
            </div>
            <h1 className="mb-1 sm:mb-2 text-2xl sm:text-3xl font-bold tracking-tight">
              {t("books")}
            </h1>
            <p className="mb-0 max-w-3xl text-xs sm:text-sm leading-5 sm:leading-6 text-emerald-50/90">
              {t("booksHelper")}
            </p>
          </div>
          <Space wrap size="small" className="w-full sm:w-auto">
            <Button
              icon={<ReloadOutlined />}
              onClick={loadData}
              loading={loading}
              ghost
              size="small"
              className="sm:size-default"
            >
              <span className="hidden sm:inline">{t("refresh")}</span>
            </Button>
            <Button
              icon={<PrinterOutlined />}
              onClick={() => setPrintModalOpen(true)}
              ghost
              size="small"
              className="sm:size-default"
            >
              <span className="hidden sm:inline">
                {t("printBookMaterials")}
              </span>
            </Button>
            {!isLibrarian && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={handleAdd}
                size="small"
                className="sm:size-default"
              >
                {t("addBook")}
              </Button>
            )}
          </Space>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card className="rounded-2xl border-slate-100">
          <Statistic
            title={t("totalBooks")}
            value={total}
            prefix={<BookOutlined />}
          />
        </Card>
        <Card className="rounded-2xl border-slate-100">
          <Statistic
            title={t("visibleNow")}
            value={booksSummary.visibleBooks}
          />
        </Card>
        <Card className="rounded-2xl border-slate-100">
          <Statistic
            title={t("visibleCopies")}
            value={booksSummary.visibleCopies}
          />
        </Card>
        <Card className="rounded-2xl border-slate-100">
          <Statistic
            title={t("availableNowShort")}
            value={booksSummary.availableNow}
            valueStyle={{ color: "#059669" }}
          />
        </Card>
      </div>

      <Card className="rounded-2xl border-slate-100 shadow-sm">
        <div className="mb-3 sm:mb-4 flex flex-col gap-2 sm:gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-1 flex-col gap-2 sm:gap-3 lg:flex-row">
            <Input
              allowClear
              className="lg:max-w-sm"
              placeholder={t("searchBooks")}
              prefix={<SearchOutlined />}
              value={searchText}
              size="small"
              onChange={(e) => {
                setSearchText(e.target.value);
                setPage(1);
              }}
            />
            <Select
              showSearch
              allowClear
              className="lg:min-w-[240px]"
              placeholder={t("filterBySection")}
              value={sectionFilter}
              optionFilterProp="label"
              size="small"
              onChange={(value) => {
                setSectionFilter(value);
                setPage(1);
              }}
              options={sections.map((section) => ({
                value: section.id,
                label: section.name,
              }))}
            />

            <Select
              showSearch
              allowClear
              className="lg:min-w-[240px]"
              placeholder={t("filterByContent")}
              value={contentFilter}
              optionFilterProp="label"
              size="small"
              onChange={(value) => {
                setContentFilter(value);
                setPage(1);
              }}
              options={contents.map((content) => ({
                value: content.id,
                label: content.name,
              }))}
            />
          </div>
          <Space wrap size="small">
            <Button
              icon={<DownloadOutlined />}
              onClick={handleExportMainData}
              loading={exportingMainData}
              size="small"
            >
              <span className="hidden sm:inline">{t("exportMainData")}</span>
            </Button>
            <Button
              icon={<FilePdfOutlined />}
              onClick={handleExportPdfData}
              loading={exportingPdfData}
              size="small"
            >
              <span className="hidden sm:inline">{t("exportPdfData")}</span>
            </Button>
            {!isLibrarian && (
              <Button
                icon={<UploadOutlined />}
                onClick={() => importFileInputRef.current?.click()}
                loading={importingMainData}
                size="small"
              >
                <span className="hidden sm:inline">{t("importMainData")}</span>
              </Button>
            )}
          </Space>
        </div>
        <div className="mb-3 sm:mb-4 flex flex-wrap items-center gap-1.5 sm:gap-2">
          <Tag
            icon={<FilterOutlined />}
            color={
              searchText || sectionFilter || contentFilter ? "green" : "default"
            }
          >
            {searchText || sectionFilter || contentFilter
              ? t("filtersActive")
              : t("allBooks")}
          </Tag>
          {sectionFilter && (
            <Tag color="cyan">
              {sections.find((section) => section.id === sectionFilter)?.name}
            </Tag>
          )}
          {contentFilter && (
            <Tag color="blue">
              {contents.find((content) => content.id === contentFilter)?.name}
            </Tag>
          )}
          {booksSummary.flaggedCopies > 0 && (
            <Tag color="orange">
              {t("attentionNeeded")}: {booksSummary.flaggedCopies}
            </Tag>
          )}
        </div>
        {/* Mobile Card View */}
        <div className="block lg:hidden space-y-3">
          {loading ? (
            <Card className="rounded-xl">
              <Empty description={t("loading")} />
            </Card>
          ) : books.length === 0 ? (
            <Card className="rounded-xl">
              <Empty description={t("noData")} />
            </Card>
          ) : (
            books.map((book) => (
              <Card
                key={book.id}
                className="rounded-xl shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Tag color="green" className="text-xs">
                          {book.code}
                        </Tag>
                        {book.section && (
                          <Tag color="cyan" className="text-xs">
                            {book.section.name}
                          </Tag>
                        )}
                      </div>
                      <h3 className="font-semibold text-base text-slate-950 mb-0.5 line-clamp-2">
                        {book.title}
                      </h3>
                      {book.author && (
                        <p className="text-xs text-slate-500 mb-0">
                          {book.author}
                        </p>
                      )}
                    </div>
                    {!isLibrarian && (
                      <Dropdown
                        menu={{
                          items: [
                            {
                              key: "edit",
                              label: t("edit"),
                              icon: <EditOutlined />,
                              onClick: () => handleEdit(book),
                            },
                            {
                              key: "delete",
                              label: t("delete"),
                              icon: <DeleteOutlined />,
                              danger: true,
                              onClick: () => {
                                Modal.confirm({
                                  title: t("deleteBookConfirm"),
                                  okText: t("yes"),
                                  okType: "danger",
                                  cancelText: t("no"),
                                  onOk: () => handleDelete(book.id),
                                });
                              },
                            },
                          ],
                        }}
                        trigger={["click"]}
                      >
                        <Button
                          type="text"
                          size="small"
                          icon={<MoreOutlined />}
                        />
                      </Dropdown>
                    )}
                  </div>

                  {book.contents && book.contents.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {book.contents.slice(0, 2).map((content) => (
                        <Tag
                          key={content.id}
                          icon={<TagsOutlined />}
                          className="text-xs"
                        >
                          {content.name}
                        </Tag>
                      ))}
                      {book.contents.length > 2 && (
                        <Tag className="text-xs">
                          +{book.contents.length - 2}
                        </Tag>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <span className="text-xs text-slate-500">
                      {t("totalCopiesColumn")}:{" "}
                      <strong>{book.total_copies || 0}</strong>
                    </span>
                    <div className="flex flex-wrap gap-1 justify-end">
                      {book.availability && (
                        <>
                          <Tag color="green" className="text-xs m-0">
                            {book.availability.available_now}
                          </Tag>
                          {book.availability.borrowed_copies > 0 && (
                            <Tag color="orange" className="text-xs m-0">
                              {book.availability.borrowed_copies}
                            </Tag>
                          )}
                          {book.availability.on_hold_copies > 0 && (
                            <Tag color="red" className="text-xs m-0">
                              {book.availability.on_hold_copies}
                            </Tag>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            ))
          )}
          {!loading && books.length > 0 && (
            <div className="flex justify-center pt-6 pb-2">
              <Pagination
                size="small"
                current={page}
                pageSize={pageSize}
                total={total}
                showSizeChanger={false}
                onChange={(p) => {
                  setPage(p);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                responsive
              />
            </div>
          )}
        </div>

        {/* Desktop Table View */}
        <div className="hidden lg:block">
          <Table
            columns={columns}
            dataSource={books}
            rowKey="id"
            loading={loading}
            size="small"
            pagination={{
              current: page,
              pageSize,
              total,
              showSizeChanger: true,
              showQuickJumper: true,
              position: ["bottomCenter"],
              showTotal: (total) => (
                <span className="text-xs sm:text-sm font-medium text-slate-500">
                  {t("total")}: {total} {t("books")}
                </span>
              ),
            }}
            onChange={handleTableChange}
            scroll={{ x: "max-content" }}
            locale={{ emptyText: <Empty description={t("noData")} /> }}
          />
        </div>
      </Card>

      {!isLibrarian && (
        <Modal
          title={editingBook ? t("editBook") : t("addBook")}
          open={modalVisible}
          onOk={handleSubmit}
          onCancel={() => setModalVisible(false)}
          okText={t("save")}
          cancelText={t("cancel")}
          width={1000}
          centered
          bodyStyle={{
            maxHeight: "70vh",
            overflowY: "auto",
            padding: "10px 24px",
          }}
        >
          <Form
            form={form}
            layout="vertical"
            requiredMark="optional"
            size="small"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-x-4 gap-y-1">
              <Form.Item
                name="section_id"
                label={t("section")}
                rules={[{ required: true }]}
              >
                <Select
                  options={sections.map((s) => ({
                    value: s.id,
                    label: s.name,
                  }))}
                  onChange={(value) => {
                    if (!editingBook && value) {
                      void generateNextCode(value);
                    }
                  }}
                />
              </Form.Item>
              <Form.Item
                name="code"
                label={t("code")}
                rules={[{ required: true }]}
                extra={
                  !editingBook && loadingNextCode
                    ? t("autoCodeHint")
                    : undefined
                }
              >
                <Input disabled={loadingNextCode} />
              </Form.Item>
              <Form.Item
                name="title"
                label={t("title")}
                rules={[{ required: true }]}
              >
                <Input />
              </Form.Item>
              <Form.Item name="author" label={t("author")}>
                <Input />
              </Form.Item>

              <Form.Item name="publisher" label={t("publisher")}>
                <Input />
              </Form.Item>

              <Form.Item name="age_range" label={t("ageRange")}>
                <Input />
              </Form.Item>

              <Form.Item
                name="design_illustration"
                label={t("designIllustration")}
              >
                <Input />
              </Form.Item>
              <Form.Item label={t("totalCopiesColumn")}>
                <InputNumber
                  className="w-full"
                  value={computedCopies}
                  disabled
                />
              </Form.Item>
            </div>

            <Form.Item
              name="content_ids"
              label={t("contents")}
              className="mb-0"
            >
              <Select
                mode="multiple"
                options={contents.map((c) => ({ value: c.id, label: c.name }))}
              />
            </Form.Item>

            <Divider titlePlacement="start" className="mt-4">
              {t("donorName")} / {t("price")} / {t("receivedBy")}
            </Divider>

            <Form.List name="acquisition_entries">
              {(fields, { add, remove }) => (
                <div className="space-y-2">
                  {fields.map((field) => (
                    <div
                      key={field.key}
                      className="grid grid-cols-1 md:grid-cols-6 gap-2 items-start"
                    >
                      <Form.Item
                        {...field}
                        name={[field.name, "donor_name"]}
                        label={t("donorName")}
                      >
                        <Input />
                      </Form.Item>
                      <Form.Item
                        {...field}
                        name={[field.name, "price"]}
                        label={t("price")}
                      >
                        <InputNumber className="w-full" min={0} />
                      </Form.Item>
                      <Form.Item
                        {...field}
                        name={[field.name, "published_year"]}
                        label={t("publishedYear")}
                      >
                        <Input />
                      </Form.Item>
                      <Form.Item
                        {...field}
                        name={[field.name, "received_date"]}
                        label={t("receivedDate")}
                        getValueProps={(v) => ({
                          value: v ? moment(v.format("YYYY-MM-DD")) : undefined,
                        })}
                        normalize={(v) => (v ? dayjs(v.format("YYYY-MM-DD")) : v)}
                      >
                        <DualDatePicker className="w-full" />
                      </Form.Item>
                      <Form.Item
                        {...field}
                        name={[field.name, "received_by"]}
                        label={t("receivedBy")}
                      >
                        <Input />
                      </Form.Item>
                      <Form.Item label=" ">
                        <Button
                          icon={<MinusCircleOutlined />}
                          danger
                          onClick={() => remove(field.name)}
                          disabled={(acquisitionEntries?.length || 0) <= 1}
                        >
                          {t("delete")}
                        </Button>
                      </Form.Item>
                    </div>
                  ))}
                  <Button
                    type="dashed"
                    icon={<PlusOutlined />}
                    onClick={() => add({ received_date: dayjs() })}
                  >
                    {t("addBook")}
                  </Button>
                </div>
              )}
            </Form.List>
          </Form>
        </Modal>
      )}

      <Modal
        title={t("printBookMaterials")}
        open={printModalOpen}
        onCancel={() => setPrintModalOpen(false)}
        onOk={handlePrintMaterials}
        okText={t("printNow")}
        cancelText={t("cancel")}
        confirmLoading={printingMaterials}
      >
        <div className="space-y-4">
          <div>
            <div className="mb-1 font-medium">{t("printTemplateType")}</div>
            <Radio.Group
              value={printTemplateType}
              onChange={(event) => setPrintTemplateType(event.target.value)}
            >
              <Radio.Button value="CARD">{t("printTemplateCard")}</Radio.Button>
              <Radio.Button value="POCKET">
                {t("printTemplatePocket")}
              </Radio.Button>
              <Radio.Button value="TAG">
                {t("printTemplateTag")}
              </Radio.Button>
            </Radio.Group>
          </div>

          <div>
            <div className="mb-1 font-medium">{t("printScope")}</div>
            <Radio.Group
              value={printScope}
              onChange={(event) => setPrintScope(event.target.value)}
            >
              {/* <Radio.Button value="ALL_FILTERED">
                {t("printScopeFiltered")}
              </Radio.Button>
              <Radio.Button value="CURRENT_PAGE">
                {t("printScopeCurrentPage")}
              </Radio.Button> */}
              <Radio.Button value="SELECTED_BOOKS">
                {t("printScopeSelectedBooks")}
              </Radio.Button>
            </Radio.Group>
          </div>

          {printScope === "SELECTED_BOOKS" && (
            <div>
              <div className="mb-1 font-medium">
                {t("printCodeSearchLabel")}
              </div>
              <Select
                showSearch
                allowClear
                optionFilterProp="label"
                value={printSectionId}
                onChange={(value) => {
                  setPrintSectionId(value);
                  void handleLoadSelectablePrintBooks(value);
                }}
                placeholder={t("printCodeSearchPlaceholder")}
                options={sections.map((section) => ({
                  value: section.id,
                  label: section.name,
                }))}
                style={{ width: "100%" }}
                className="mb-2"
              />
              {/* <div className="mb-1 font-medium">{t("printSelectBooks")}</div> */}
              {/* <Select
                mode="multiple"
                showSearch
                optionFilterProp="label"
                placeholder={t("printSelectBooksPlaceholder")}
                value={selectedPrintBookIds}
                onChange={(value) => {
                  setSelectedPrintBookIds(value);
                  setSelectedPrintBooksById((previous) => {
                    const next = { ...previous };
                    selectablePrintBooks.forEach((book) => {
                      if (value.includes(book.id)) {
                        next[book.id] = book;
                      }
                    });
                    Object.keys(next).forEach((id) => {
                      if (!value.includes(id)) {
                        delete next[id];
                      }
                    });
                    return next;
                  });
                }}
                loading={loadingSelectablePrintBooks}
                disabled={!printSectionId}
                options={selectablePrintBookOptions}
                notFoundContent={t("printCodeSearchHint")}
                style={{ width: "100%" }}
              /> */}
              {printMode === "SELECTED_COPIES" && (
                <div className="mt-4">
                  <div className="mb-1 font-medium">
                    {t("selectBookCopyTitle")}
                  </div>
                  <Select
                    mode="multiple"
                    showSearch
                    optionFilterProp="label"
                    placeholder={t("selectBookCopyTitle")}
                    value={selectedPrintCopyIds}
                    onChange={(value) => {
                      setSelectedPrintCopyIds(value);
                      setSelectedPrintCopiesById((previous) => {
                        const next = { ...previous };
                        selectablePrintCopies.forEach((copy) => {
                          if (value.includes(copy.id)) {
                            next[copy.id] = copy;
                          }
                        });
                        Object.keys(next).forEach((id) => {
                          if (!value.includes(id)) {
                            delete next[id];
                          }
                        });
                        return next;
                      });
                    }}
                    loading={loadingSelectablePrintBooks}
                    disabled={!printSectionId || !selectablePrintCopies.length}
                    options={selectablePrintCopyOptions}
                    notFoundContent={t("printCodeSearchHint")}
                    style={{ width: "100%" }}
                  />
                </div>
              )}
            </div>
          )}

          {printScope === "SELECTED_BOOKS" && (
            <div>
              <div className="mb-1 font-medium">{t("printGranularity")}</div>
              <Radio.Group
                value={printMode}
                onChange={(event) => setPrintMode(event.target.value)}
              >
                <Radio.Button value="ALL_COPIES">
                  {t("printGranularityAllCopies")}
                </Radio.Button>
                <Radio.Button value="SELECTED_COPIES">
                  {t("printGranularityCopies")}
                </Radio.Button>
              </Radio.Group>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
