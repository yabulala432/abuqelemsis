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
import { useAppSettings } from '../contexts/AppSettingsContext';

export const Sections = () => {
  const { t } = useAppSettings();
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
    } catch {
      message.error(t('failedLoadSections'));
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
      message.success(t('sectionDeleted'));
      loadSections();
    } catch {
      message.error(t('failedDeleteSection'));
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
        message.success(t('sectionUpdated'));
      } else {
        await apiService.createSection(sectionData);
        message.success(t('sectionCreated'));
      }
      setModalVisible(false);
      loadSections();
    } catch {
      message.error(t('failedSaveSection'));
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
      title: t('sheetIndex'),
      dataIndex: 'sheet_index',
      key: 'sheet_index',
      sorter: (a, b) => (a.sheet_index ?? 0) - (b.sheet_index ?? 0),
      width: 120,
    },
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
            render: (_: unknown, record: Section) => (
              <Space>
                <Button
                  type="link"
                  icon={<EditOutlined />}
                  onClick={() => handleEdit(record)}
                >
                  {t('edit')}
                </Button>
                <Popconfirm
                  title={t('deleteSectionConfirm')}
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
        <h1 className="text-2xl font-bold">{t('sectionsTitle')}</h1>
        {!isLibrarian && (
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            {t('addSection')}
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
          title={editingSection ? t('editSection') : t('addSection')}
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
            <Form.Item name="sheet_index" label={t('sheetIndex')}>
              <InputNumber style={{ width: '100%' }} min={0} />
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
