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
import { useAppSettings } from '../contexts/AppSettingsContext';

export const Contents = () => {
  const { t } = useAppSettings();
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
    } catch {
      message.error(t('failedLoadContents'));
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
      message.success(t('contentDeleted'));
      loadContents();
    } catch {
      message.error(t('failedDeleteContent'));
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
        message.success(t('contentUpdated'));
      } else {
        await apiService.createContent(contentData);
        message.success(t('contentCreated'));
      }
      setModalVisible(false);
      loadContents();
    } catch {
      message.error(t('failedSaveContent'));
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
      title: t('name'),
      dataIndex: 'name',
      key: 'name',
      sorter: (a, b) => a.name.localeCompare(b.name),
    },
    {
      title: t('description'),
      dataIndex: 'description',
      key: 'description',
    },
    ...(!isLibrarian
      ? [
          {
            title: t('actions'),
            key: 'actions',
            render: (_: unknown, record: Content) => (
              <Space>
                <Button
                  type="link"
                  icon={<EditOutlined />}
                  onClick={() => handleEdit(record)}
                >
                  {t('edit')}
                </Button>
                <Popconfirm
                  title={t('deleteContentConfirm')}
                  onConfirm={() => handleDelete(record.id)}
                  okText={t('yes')}
                  cancelText={t('no')}
                >
                  <Button type="link" danger icon={<DeleteOutlined />}>
                    {t('delete')}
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
        <h1 className="text-2xl font-bold">{t('contentsTitle')}</h1>
        {!isLibrarian && (
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            {t('addContent')}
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
          title={editingContent ? t('editContent') : t('addContent')}
          open={modalVisible}
          onOk={handleSubmit}
          onCancel={() => setModalVisible(false)}
          okText={t('save')}
          cancelText={t('cancel')}
        >
          <Form form={form} layout="vertical">
            <Form.Item
              name="name"
              label={t('name')}
              rules={[{ required: true, message: t('pleaseEnterName') }]}
            >
              <Input />
            </Form.Item>
            <Form.Item name="description" label={t('description')}>
              <Input.TextArea rows={3} />
            </Form.Item>
          </Form>
        </Modal>
      )}
    </div>
  );
};
