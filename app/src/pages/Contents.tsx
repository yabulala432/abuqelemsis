import { useEffect, useState } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  Space,
  message,
  Popconfirm,
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { TablePaginationConfig } from 'antd/es/table/interface';
import { apiService } from '../services/api.service';
import type { Content } from '../types/entities';
import type { Database } from '../types/database';
import { authService } from '../services/auth.service';

export const Contents = () => {
  const [contents, setContents] = useState<Content[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingContent, setEditingContent] = useState<Content | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [form] = Form.useForm();
  const currentUser = authService.getCurrentUser();
  const isLibrarian = currentUser?.role === 'LIBRARIAN';

  useEffect(() => {
    loadContents();
  }, [page, pageSize]);

  const loadContents = async () => {
    setLoading(true);
    try {
      const result = await apiService.getContentsPaged(page, pageSize);
      setContents(result.data);
      setTotal(result.pagination.total);
    } catch (error) {
      message.error('Failed to load contents');
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingContent(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (record: Content) => {
    setEditingContent(record);
    form.setFieldsValue(record);
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await apiService.deleteContent(id);
      message.success('Content deleted successfully');
      loadContents();
    } catch (error) {
      message.error('Failed to delete content');
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const contentData: Database['public']['Tables']['contents']['Insert'] = {
        name: values.name,
        description: values.description || null,
      };

      if (editingContent) {
        await apiService.updateContent(editingContent.id, contentData);
        message.success('Content updated successfully');
      } else {
        await apiService.createContent(contentData);
        message.success('Content created successfully');
      }
      setModalVisible(false);
      loadContents();
    } catch (error) {
      message.error('Failed to save content');
    }
  };

  const handleTableChange = (pagination: TablePaginationConfig) => {
    const current = pagination.current || 1;
    const size = pagination.pageSize || 10;
    setPage(current);
    setPageSize(size);
  };

  const columns: ColumnsType<Content> = [
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
      sorter: (a, b) => a.name.localeCompare(b.name),
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
    },
    ...(!isLibrarian
      ? [
          {
            title: 'Actions',
            key: 'actions',
            render: (_: unknown, record: Content) => (
              <Space>
                <Button
                  type="link"
                  icon={<EditOutlined />}
                  onClick={() => handleEdit(record)}
                >
                  Edit
                </Button>
                <Popconfirm
                  title="Are you sure you want to delete this content?"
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
        <h1 className="text-2xl font-bold">Contents</h1>
        {!isLibrarian && (
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            Add Content
          </Button>
        )}
      </div>

      <Table
        columns={columns}
        dataSource={contents}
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

      {!isLibrarian && (
        <Modal
          title={editingContent ? 'Edit Content' : 'Add Content'}
          open={modalVisible}
          onOk={handleSubmit}
          onCancel={() => setModalVisible(false)}
        >
          <Form form={form} layout="vertical">
            <Form.Item
              name="name"
              label="Name"
              rules={[{ required: true, message: 'Please enter name' }]}
            >
              <Input />
            </Form.Item>
            <Form.Item name="description" label="Description">
              <Input.TextArea rows={3} />
            </Form.Item>
          </Form>
        </Modal>
      )}
    </div>
  );
};
