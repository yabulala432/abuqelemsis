import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  Select,
  message,
  InputNumber,
  MenuProps,
  Dropdown,
  Divider,
} from "antd";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SearchOutlined,
  MoreOutlined,
  DownloadOutlined,
  UploadOutlined,
  MinusCircleOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import type {
  SorterResult,
  TablePaginationConfig,
} from "antd/es/table/interface";
import { apiService } from "../services/api.service";
import type { BookWithRelations, Content, Section } from "../types/entities";
import type { Database } from "../types/database";
import { authService } from "../services/auth.service";
import { useAppSettings } from "../contexts/AppSettingsContext";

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
  const [importingMainData, setImportingMainData] = useState(false);
  const importFileInputRef = useRef<HTMLInputElement>(null);
  const [form] = Form.useForm();
  const acquisitionEntries = Form.useWatch("acquisition_entries", form) as
    | Array<{
        donor_name?: string | null;
        price?: number | null;
        received_by?: string | null;
        received_month?: string | null;
        received_year?: string | null;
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
  }, [page, pageSize, searchText, sectionFilter, contentFilter, sortBy, sortOrder]);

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

  const handleAdd = () => {
    setEditingBook(null);
    form.resetFields();
    form.setFieldsValue({
      acquisition_entries: [{}],
    });
    setModalVisible(true);
  };

  const handleEdit = (record: BookWithRelations) => {
    const fromEntries = Array.isArray(record.acquisition_entries)
      ? (record.acquisition_entries as Array<Record<string, unknown>>).map((entry) => ({
          donor_name: entry?.donor_name ? String(entry.donor_name) : null,
          price:
            entry?.price === null || entry?.price === undefined
              ? null
              : Number(entry.price),
          received_by: entry?.received_by ? String(entry.received_by) : null,
          received_month: entry?.received_month
            ? String(entry.received_month)
            : null,
          received_year: entry?.received_year ? String(entry.received_year) : null,
        }))
      : [];

    const fallbackEntry =
      record.donor_name ||
      record.price !== null ||
      record.received_by ||
      record.received_month ||
      record.received_year
        ? [
            {
              donor_name: record.donor_name,
              price:
                record.price !== null && record.price !== undefined
                  ? Number(record.price)
                  : null,
              received_by: record.received_by,
              received_month: record.received_month,
              received_year: record.received_year,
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
            received_month: entry?.received_month || null,
            received_year: entry?.received_year || null,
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
        published_year: values.published_year || null,
        translator: values.translator || null,
        donor_name: firstEntry.donor_name ?? null,
        price: firstEntry.price ?? null,
        received_by: firstEntry.received_by ?? null,
        received_month: firstEntry.received_month ?? null,
        received_year: firstEntry.received_year ?? null,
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
      const rawField = String(currentSorter.columnKey || currentSorter.field || "");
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

  const handleImportMainData = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setImportingMainData(true);
    try {
      await apiService.importBooksMainData(file);
      message.success(t("importMainDataSuccess"));
      await Promise.all([loadLookups(), loadData()]);
    } catch (error) {
      message.error(error instanceof Error ? error.message : t("importMainDataFailed"));
    } finally {
      setImportingMainData(false);
      event.target.value = "";
    }
  };

  const sectionMap = useMemo(() => {
    const map = new Map<string, Section>();
    sections.forEach((section) => map.set(section.id, section));
    return map;
  }, [sections]);

  const columns: ColumnsType<BookWithRelations> = [
    {
      title: t("code"),
      dataIndex: "code",
      key: "code",
      sorter: true,
      sortOrder: sortBy === "code" ? (sortOrder === "desc" ? "descend" : "ascend") : null,
      width: 140,
    },
    {
      title: t("title"),
      dataIndex: "title",
      key: "title",
      sorter: true,
      sortOrder: sortBy === "title" ? (sortOrder === "desc" ? "descend" : "ascend") : null,
      width: 260,
    },
    {
      title: t("section"),
      dataIndex: "section_name",
      key: "section",
      sorter: true,
      sortOrder: sortBy === "section" ? (sortOrder === "desc" ? "descend" : "ascend") : null,
      render: (_, record) =>
        record.section?.name || sectionMap.get(record.section_id)?.name || "-",
      width: 220,
    },
    {
      title: t("contents"),
      key: "contents",
      render: (_, record) =>
        record.contents && record.contents.length
          ? record.contents.map((item) => item.name).join(", ")
          : "-",
      width: 280,
    },
    {
      title: t("author"),
      dataIndex: "author",
      key: "author",
      sorter: true,
      sortOrder: sortBy === "author" ? (sortOrder === "desc" ? "descend" : "ascend") : null,
      width: 200,
    },
    {
      title: t("totalCopiesColumn"),
      dataIndex: "total_copies",
      key: "total_copies",
      sorter: true,
      sortOrder:
        sortBy === "total_copies" ? (sortOrder === "desc" ? "descend" : "ascend") : null,
      width: 120,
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
    <div>
      <input
        ref={importFileInputRef}
        type="file"
        accept=".xlsx,.xls"
        style={{ display: "none" }}
        onChange={handleImportMainData}
      />
      <div className="mb-2 w-full gap-4 items-center flex">
        <Input
          placeholder={t("searchBooks")}
          prefix={<SearchOutlined />}
          onChange={(e) => {
            setSearchText(e.target.value);
            setPage(1);
          }}
          style={{ width: 300 }}
        />
        <Select
          showSearch
          allowClear
          placeholder={t("filterBySection")}
          value={sectionFilter}
          optionFilterProp="label"
          onChange={(value) => {
            setSectionFilter(value);
            setPage(1);
          }}
          style={{ width: 260 }}
          options={sections.map((section) => ({
            value: section.id,
            label: section.name,
          }))}
        />

        <Select
          showSearch
          allowClear
          placeholder={t("filterByContent")}
          value={contentFilter}
          optionFilterProp="label"
          onChange={(value) => {
            setContentFilter(value);
            setPage(1);
          }}
          style={{ width: 260 }}
          options={contents.map((content) => ({
            value: content.id,
            label: content.name,
          }))}
        />
        <Button
          icon={<DownloadOutlined />}
          onClick={handleExportMainData}
          loading={exportingMainData}
        >
          {t("exportMainData")}
        </Button>
        {!isLibrarian && (
          <Button
            icon={<UploadOutlined />}
            onClick={() => importFileInputRef.current?.click()}
            loading={importingMainData}
          >
            {t("importMainData")}
          </Button>
        )}
        {!isLibrarian && (
          <Button
            className="ml-auto"
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleAdd}
          >
            {t("addBook")}
          </Button>
        )}
      </div>

      <div className="overflow-x-auto">
        <Table
          columns={columns}
          dataSource={books}
          rowKey="id"
          loading={loading}
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: true,
          }}
          onChange={handleTableChange}
          scroll={{ x: "max-content" }}
        />
      </div>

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
          <Form form={form} layout="vertical" requiredMark="optional" size="small">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-x-4 gap-y-1">
              <Form.Item name="code" label={t("code")} rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item name="title" label={t("title")} rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item name="author" label={t("author")}>
                <Input />
              </Form.Item>

              <Form.Item name="publisher" label={t("publisher")}>
                <Input />
              </Form.Item>
              <Form.Item name="published_year" label={t("publishedYear")}>
                <Input />
              </Form.Item>
              <Form.Item name="translator" label={t("translator")}>
                <Input />
              </Form.Item>

              <Form.Item name="age_range" label={t("ageRange")}>
                <Input />
              </Form.Item>

              <Form.Item name="design_illustration" label={t("designIllustration")}>
                <Input />
              </Form.Item>
              <Form.Item label={t("totalCopiesColumn")}>
                <InputNumber className="w-full" value={computedCopies} disabled />
              </Form.Item>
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
                />
              </Form.Item>
            </div>

            <Form.Item name="content_ids" label={t("contents")} className="mb-0">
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
                        name={[field.name, "received_by"]}
                        label={t("receivedBy")}
                      >
                        <Input />
                      </Form.Item>
                      <Form.Item
                        {...field}
                        name={[field.name, "received_month"]}
                        label={t("month")}
                      >
                        <Input />
                      </Form.Item>
                      <Form.Item
                        {...field}
                        name={[field.name, "received_year"]}
                        label={t("year")}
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
                  <Button type="dashed" icon={<PlusOutlined />} onClick={() => add({})}>
                    {t("addBook")}
                  </Button>
                </div>
              )}
            </Form.List>
          </Form>
        </Modal>
      )}
    </div>
  );
};
