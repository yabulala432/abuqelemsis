import { useEffect, useMemo, useState } from "react";
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  Select,
  Space,
  message,
  Popconfirm,
  InputNumber,
} from "antd";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import type { TablePaginationConfig } from "antd/es/table/interface";
import { apiService } from "../services/api.service";
import type { BookWithRelations, Content, Section } from "../types/entities";
import type { Database } from "../types/database";
import { authService } from "../services/auth.service";

export const Books = () => {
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
          {
            title: "Actions",
            key: "actions",
            fixed: "right" as const,
            width: 140,
            render: (_: unknown, record: BookWithRelations) => (
              <Space>
                <Button
                  type="link"
                  icon={<EditOutlined />}
                  onClick={() => handleEdit(record)}
                >
                  Edit
                </Button>
                <Popconfirm
                  title="Are you sure you want to delete this book?"
                  onConfirm={() => handleDelete(record.id)}
                  okText="Yes"
                  cancelText="No"
                >
                  <Button type="link" danger icon={<DeleteOutlined />}>
                    Delete
                  </Button>
                </Popconfirm>
              </Space>
            ),
          } as const,
        ]
      : []),
  ];

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Books</h1>
        {!isLibrarian && (
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            Add Book
          </Button>
        )}
      </div>

      <div className="mb-4 flex items-center gap-4 flex-wrap">
        <Input
          placeholder="Search by title, author, or code"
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
          placeholder="Filter by section"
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
          placeholder="Filter by content"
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
          width={800}
        >
          <Form form={form} layout="vertical">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Form.Item
                name="code"
                label="Code"
                rules={[{ required: true, message: "Please enter code" }]}
              >
                <Input />
              </Form.Item>
              <Form.Item
                name="title"
                label="Title"
                rules={[{ required: true, message: "Please enter title" }]}
              >
                <Input />
              </Form.Item>
              <Form.Item name="author" label="Author">
                <Input />
              </Form.Item>
              <Form.Item name="publisher" label="Publisher">
                <Input />
              </Form.Item>
              <Form.Item name="published_year" label="Published Year">
                <Input />
              </Form.Item>
              <Form.Item name="translator" label="Translator">
                <Input />
              </Form.Item>
              <Form.Item name="donor_name" label="Donor Name">
                <Input />
              </Form.Item>
              <Form.Item name="price" label="Price">
                <InputNumber style={{ width: "100%" }} min={0} />
              </Form.Item>
              <Form.Item name="received_by" label="Received By">
                <Input />
              </Form.Item>
              <Form.Item name="received_month" label="Received Month">
                <Input />
              </Form.Item>
              <Form.Item name="received_year" label="Received Year">
                <Input />
              </Form.Item>
              <Form.Item
                name="design_illustration"
                label="Design / Illustration"
              >
                <Input />
              </Form.Item>
              <Form.Item name="age_range" label="Age Range">
                <Input />
              </Form.Item>
              <Form.Item name="total_copies" label="Total Copies">
                <InputNumber style={{ width: "100%" }} min={0} />
              </Form.Item>
              <Form.Item
                name="section_id"
                label="Section"
                rules={[{ required: true, message: "Please select section" }]}
              >
                <Select placeholder="Select section">
                  {sections.map((section) => (
                    <Select.Option key={section.id} value={section.id}>
                      {section.name}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
              <Form.Item name="content_ids" label="Contents">
                <Select mode="multiple" placeholder="Select contents">
                  {contents.map((content) => (
                    <Select.Option key={content.id} value={content.id}>
                      {content.name}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </div>
          </Form>
        </Modal>
      )}
    </div>
  );
};
