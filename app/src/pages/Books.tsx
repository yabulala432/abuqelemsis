import { useEffect, useState } from 'react';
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
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, SearchOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { TablePaginationConfig } from 'antd/es/table/interface';
import { apiService } from '../services/api.service';
import type { BookWithRelations, Category, Subject } from '../types/entities';
import type { Database } from '../types/database';

export const Books = () => {
  const [books, setBooks] = useState<BookWithRelations[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingBook, setEditingBook] = useState<BookWithRelations | null>(null);
  const [searchText, setSearchText] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [form] = Form.useForm();

  useEffect(() => {
    loadLookups();
  }, []);

  useEffect(() => {
    loadData();
  }, [page, pageSize, searchText, categoryFilter]);

  const loadLookups = async () => {
    try {
      const [categoriesData, subjectsData] = await Promise.all([
        apiService.getCategories(),
        apiService.getSubjects(),
      ]);
      setCategories(categoriesData);
      setSubjects(subjectsData);
    } catch (error) {
      message.error('Failed to load categories/subjects');
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const result = await apiService.getBooksPaged(page, pageSize, {
        search: searchText || undefined,
        category_id: categoryFilter || undefined,
      });
      setBooks(result.data);
      setTotal(result.pagination.total);
    } catch (error) {
      message.error('Failed to load data');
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
      category_id: record.category_id || undefined,
      subject_id: record.subject_id || undefined,
    });
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await apiService.deleteBook(id);
      message.success('Book deleted successfully');
      loadData();
    } catch (error) {
      message.error('Failed to delete book');
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const bookData: Database['public']['Tables']['books']['Insert'] = {
        title: values.title,
        author: values.author || null,
        publisher: values.publisher || null,
        year: values.year || null,
        language: values.language || null,
        isbn: values.isbn || null,
        accession_number: values.accession_number,
        shelf_location: values.shelf_location || null,
        category_id: values.category_id || null,
        subject_id: values.subject_id || null,
        book_count: values.book_count ?? 1,
      };

      if (editingBook) {
        await apiService.updateBook(editingBook.id, bookData);
        message.success('Book updated successfully');
      } else {
        await apiService.createBook(bookData);
        message.success('Book created successfully');
      }
      setModalVisible(false);
      loadData();
    } catch (error) {
      message.error('Failed to save book');
    }
  };

  const handleTableChange = (pagination: TablePaginationConfig) => {
    const current = pagination.current || 1;
    const size = pagination.pageSize || 10;
    setPage(current);
    setPageSize(size);
  };

  const columns: ColumnsType<BookWithRelations> = [
    {
      title: 'Title',
      dataIndex: 'title',
      key: 'title',
      sorter: (a, b) => a.title.localeCompare(b.title),
    },
    {
      title: 'Author',
      dataIndex: 'author',
      key: 'author',
      sorter: (a, b) => (a.author || '').localeCompare(b.author || ''),
    },
    {
      title: 'Category',
      key: 'category',
      render: (_, record) => record.category?.name || '-',
    },
    {
      title: 'Subject',
      key: 'subject',
      render: (_, record) => record.subject?.name || '-',
    },
    {
      title: 'Shelf Location',
      dataIndex: 'shelf_location',
      key: 'shelf_location',
    },
    {
      title: 'Accession Number',
      dataIndex: 'accession_number',
      key: 'accession_number',
    },
    {
      title: 'Book Count',
      dataIndex: 'book_count',
      key: 'book_count',
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) => (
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
    },
  ];

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Books</h1>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
          Add Book
        </Button>
      </div>

      <div className="mb-4 flex items-center gap-4 flex-wrap">
        <Input
          placeholder="Search by title, author, or accession number"
          prefix={<SearchOutlined />}
          onChange={(e) => {
            setSearchText(e.target.value);
            setPage(1);
          }}
          style={{ width: 300 }}
        />
        <Select
          allowClear
          placeholder="Filter by category"
          value={categoryFilter}
          onChange={(value) => {
            setCategoryFilter(value);
            setPage(1);
          }}
          style={{ width: 260 }}
        >
          {categories.map((cat) => (
            <Select.Option key={cat.id} value={cat.id}>
              {cat.name}
            </Select.Option>
          ))}
        </Select>
      </div>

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
      />

      <Modal
        title={editingBook ? 'Edit Book' : 'Add Book'}
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={() => setModalVisible(false)}
        width={600}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="title"
            label="Title"
            rules={[{ required: true, message: 'Please enter title' }]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="author" label="Author">
            <Input />
          </Form.Item>
          <Form.Item name="publisher" label="Publisher">
            <Input />
          </Form.Item>
          <Form.Item name="year" label="Year">
            <InputNumber style={{ width: '100%' }} min={1000} max={9999} />
          </Form.Item>
          <Form.Item name="language" label="Language">
            <Input />
          </Form.Item>
          <Form.Item name="isbn" label="ISBN">
            <Input />
          </Form.Item>
          <Form.Item
            name="accession_number"
            label="Accession Number"
            rules={[{ required: true, message: 'Please enter accession number' }]}
          >
            <Input />
          </Form.Item>
          <Form.Item name="shelf_location" label="Shelf Location">
            <Input />
          </Form.Item>
          <Form.Item name="book_count" label="Book Count">
            <InputNumber style={{ width: '100%' }} min={0} />
          </Form.Item>
          <Form.Item name="category_id" label="Category">
            <Select allowClear placeholder="Select category">
              {categories.map((cat) => (
                <Select.Option key={cat.id} value={cat.id}>
                  {cat.name}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="subject_id" label="Subject">
            <Select allowClear placeholder="Select subject">
              {subjects.map((sub) => (
                <Select.Option key={sub.id} value={sub.id}>
                  {sub.name}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
