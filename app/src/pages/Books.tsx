import { useEffect, useMemo, useState } from "react";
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
} from "antd";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SearchOutlined,
  MoreOutlined,
  DownloadOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import type { TablePaginationConfig } from "antd/es/table/interface";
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
  const [exportingMainData, setExportingMainData] = useState(false);
  const [form] = Form.useForm();
  const currentUser = authService.getCurrentUser();
  const isLibrarian = currentUser?.role === "LIBRARIAN";

  useEffect(() => {
    loadLookups();
  }, []);

  useEffect(() => {
    loadData();
  }, [page, pageSize, searchText, sectionFilter, contentFilter]);

  const loadLookups = async () => {
    try {
      const [sectionsData, contentsData] = await Promise.all([
        apiService.getSections(),
        apiService.getContents(),
      ]);
      setSections(sectionsData);
      setContents(contentsData);
    } catch (error) {
      message.error("Failed to load sections/contents");
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const result = await apiService.getBooksPaged(page, pageSize, {
        search: searchText || undefined,
        section_id: sectionFilter || undefined,
        content_id: contentFilter || undefined,
      });
      setBooks(result.data);
      setTotal(result.pagination.total);
    } catch (error) {
      message.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingBook(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (record: BookWithRelations) => {
    setEditingBook(record);
    form.setFieldsValue({
      ...record,
      section_id: record.section_id,
      content_ids: record.contents?.map((content) => content.id) || [],
      price:
        record.price !== null && record.price !== undefined
          ? Number(record.price)
          : undefined,
    });
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await apiService.deleteBook(id);
      message.success("Book deleted successfully");
      loadData();
    } catch (error) {
      message.error("Failed to delete book");
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const bookData: Database["public"]["Tables"]["books"]["Insert"] & {
        content_ids?: string[];
      } = {
        code: values.code,
        title: values.title,
        author: values.author || null,
        publisher: values.publisher || null,
        published_year: values.published_year || null,
        translator: values.translator || null,
        donor_name: values.donor_name || null,
        price: values.price ?? null,
        received_by: values.received_by || null,
        received_month: values.received_month || null,
        received_year: values.received_year || null,
        design_illustration: values.design_illustration || null,
        age_range: values.age_range || null,
        total_copies: values.total_copies ?? 1,
        section_id: values.section_id,
        content_ids: values.content_ids || [],
      };

      if (editingBook) {
        await apiService.updateBook(editingBook.id, bookData);
        message.success("Book updated successfully");
      } else {
        await apiService.createBook(bookData);
        message.success("Book created successfully");
      }
      setModalVisible(false);
      loadData();
    } catch (error) {
      message.error("Failed to save book");
    }
  };

  const handleTableChange = (pagination: TablePaginationConfig) => {
    const current = pagination.current || 1;
    const size = pagination.pageSize || 10;
    setPage(current);
    setPageSize(size);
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

  const sectionMap = useMemo(() => {
    const map = new Map<string, Section>();
    sections.forEach((section) => map.set(section.id, section));
    return map;
  }, [sections]);

  const columns: ColumnsType<BookWithRelations> = [
    {
      title: "Code",
      dataIndex: "code",
      key: "code",
      sorter: (a, b) => a.code.localeCompare(b.code),
      width: 140,
    },
    {
      title: "Title",
      dataIndex: "title",
      key: "title",
      sorter: (a, b) => a.title.localeCompare(b.title),
      width: 260,
    },
    {
      title: "Section",
      key: "section",
      render: (_, record) =>
        record.section?.name || sectionMap.get(record.section_id)?.name || "-",
      width: 220,
    },
    {
      title: "Contents",
      key: "contents",
      render: (_, record) =>
        record.contents && record.contents.length
          ? record.contents.map((item) => item.name).join(", ")
          : "-",
      width: 280,
    },
    {
      title: "Author",
      dataIndex: "author",
      key: "author",
      width: 200,
    },
    {
      title: "Total Copies",
      dataIndex: "total_copies",
      key: "total_copies",
      width: 120,
    },
    ...(!isLibrarian
      ? [
          // Inside your ColumnsType array...
          {
            title: "Actions",
            key: "actions",
            fixed: "right" as const,
            width: 80, // Reduced width since it's just an icon now
            render: (_: unknown, record: BookWithRelations) => {
              // Define the menu items for the dropdown
              const items: MenuProps["items"] = [
                {
                  key: "edit",
                  label: "Edit",
                  icon: <EditOutlined />,
                  onClick: () => handleEdit(record),
                },
                {
                  key: "delete",
                  label: "Delete",
                  icon: <DeleteOutlined />,
                  danger: true,
                  onClick: () => {
                    // Trigger Popconfirm manually or use Modal.confirm
                    Modal.confirm({
                      title: "Are you sure you want to delete this book?",
                      okText: "Yes",
                      okType: "danger",
                      cancelText: "No",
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
      {/* <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Booksd</h1>
        
      </div> */}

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
          // Mapping the data to the 'options' prop is the modern AntD way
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
          title={editingBook ? "Edit Book" : "Add Book"}
          open={modalVisible}
          onOk={handleSubmit}
          onCancel={() => setModalVisible(false)}
          width={1000} // Slightly wider to accommodate 3 columns
          centered // Centers it on screen
          bodyStyle={{
            maxHeight: "70vh",
            overflowY: "auto",
            padding: "10px 24px",
          }} // Limits height if it grows
        >
          <Form
            form={form}
            layout="vertical"
            requiredMark="optional"
            size="small" // Makes inputs and labels more compact
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-x-4 gap-y-1">
              {/* Row 1 */}
              <Form.Item name="code" label="Code" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item
                name="title"
                label="Title"
                rules={[{ required: true }]}
              >
                <Input />
              </Form.Item>
              <Form.Item name="author" label="Author">
                <Input />
              </Form.Item>

              {/* Row 2 */}
              <Form.Item name="publisher" label="Publisher">
                <Input />
              </Form.Item>
              <Form.Item name="published_year" label="Published Year">
                <Input />
              </Form.Item>
              <Form.Item name="translator" label="Translator">
                <Input />
              </Form.Item>

              {/* Row 3 */}
              <Form.Item name="donor_name" label="Donor Name">
                <Input />
              </Form.Item>
              <Form.Item name="price" label="Price">
                <InputNumber className="w-full" min={0} />
              </Form.Item>
              <Form.Item name="age_range" label="Age Range">
                <Input />
              </Form.Item>

              {/* Row 4 */}
              <Form.Item name="received_by" label="Received By">
                <Input />
              </Form.Item>
              <Form.Item name="received_month" label="Month">
                <Input />
              </Form.Item>
              <Form.Item name="received_year" label="Year">
                <Input />
              </Form.Item>

              {/* Row 5 - Spanning columns for better look */}
              <Form.Item
                name="design_illustration"
                label="Design / Illustration"
              >
                <Input />
              </Form.Item>
              <Form.Item name="total_copies" label="Total Copies">
                <InputNumber className="w-full" min={0} />
              </Form.Item>
              <Form.Item
                name="section_id"
                label="Section"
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

            {/* Full width row for multi-select */}
            <Form.Item name="content_ids" label="Contents" className="mb-0">
              <Select
                mode="multiple"
                options={contents.map((c) => ({ value: c.id, label: c.name }))}
              />
            </Form.Item>
          </Form>
        </Modal>
      )}
    </div>
  );
};
