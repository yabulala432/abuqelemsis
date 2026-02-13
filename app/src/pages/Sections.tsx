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
  InputNumber,
} from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { TablePaginationConfig } from 'antd/es/table/interface';
import { apiService } from '../services/api.service';
import type { Section } from '../types/entities';
import type { Database } from '../types/database';
import { authService } from '../services/auth.service';

export const Sections = () => {
  const [sections, setSections] = useState<Section[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingSection, setEditingSection] = useState<Section | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [form] = Form.useForm();
  const currentUser = authService.getCurrentUser();
  const isLibrarian = currentUser?.role === 'LIBRARIAN';

  useEffect(() => {
    loadSections();
  }, [page, pageSize]);

  const loadSections = async () => {
    setLoading(true);
    try {
      const result = await apiService.getSectionsPaged(page, pageSize);
      setSections(result.data);
      setTotal(result.pagination.total);
    } catch (error) {
      message.error('Failed to load sections');
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingSection(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (record: Section) => {
    setEditingSection(record);
    form.setFieldsValue(record);
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await apiService.deleteSection(id);
      message.success('Section deleted successfully');
      loadSections();
    } catch (error) {
      message.error('Failed to delete section');
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const sectionData: Database['public']['Tables']['sections']['Insert'] = {
        name: values.name,
        sheet_index: values.sheet_index ?? null,
        description: values.description || null,
      };

      if (editingSection) {
        await apiService.updateSection(editingSection.id, sectionData);
        message.success('Section updated successfully');
      } else {
        await apiService.createSection(sectionData);
        message.success('Section created successfully');
      }
      setModalVisible(false);
      loadSections();
    } catch (error) {
      message.error('Failed to save section');
    }
  };

  const handleTableChange = (pagination: TablePaginationConfig) => {
    const current = pagination.current || 1;
    const size = pagination.pageSize || 10;
    setPage(current);
    setPageSize(size);
  };

  const columns: ColumnsType<Section> = [
    {
      title: 'Sheet Index',
      dataIndex: 'sheet_index',
      key: 'sheet_index',
      sorter: (a, b) => (a.sheet_index ?? 0) - (b.sheet_index ?? 0),
      width: 120,
    },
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
            render: (_: unknown, record: Section) => (
              <Space>
                <Button
                  type="link"
                  icon={<EditOutlined />}
                  onClick={() => handleEdit(record)}
                >
                  Edit
                </Button>
                <Popconfirm
                  title="Are you sure you want to delete this section?"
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
        <h1 className="text-2xl font-bold">Sections</h1>
        {!isLibrarian && (
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            Add Section
          </Button>
        )}
      </div>

      <Table
        columns={columns}
        dataSource={sections}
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
          title={editingSection ? 'Edit Section' : 'Add Section'}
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
            <Form.Item name="sheet_index" label="Sheet Index">
              <InputNumber style={{ width: '100%' }} min={0} />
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
