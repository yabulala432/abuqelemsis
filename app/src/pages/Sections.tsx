import { useEffect, useMemo, useState } from 'react';
import {
  Table,
  Button,
  Card,
  Empty,
  Modal,
  Form,
  Input,
  Space,
  Statistic,
  Tag,
  Typography,
  message,
  Popconfirm,
  InputNumber,
} from 'antd';
import {
  AppstoreOutlined,
  EditOutlined,
  DeleteOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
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
  const [searchText, setSearchText] = useState('');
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

  const filteredSections = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    if (!query) return sections;
    return sections.filter((section) =>
      [section.name, section.description, String(section.sheet_index ?? '')]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query)),
    );
  }, [sections, searchText]);

  const sectionsWithDescriptions = useMemo(
    () => sections.filter((section) => Boolean(section.description)).length,
    [sections],
  );

  const columns: ColumnsType<Section> = [
    {
      title: t('sheetIndex'),
      dataIndex: 'sheet_index',
      key: 'sheet_index',
      sorter: (a, b) => (a.sheet_index ?? 0) - (b.sheet_index ?? 0),
      width: 120,
      render: (value) =>
        value === null || value === undefined ? (
          <Tag>{t('unsorted')}</Tag>
        ) : (
          <Tag color="green">{value}</Tag>
        ),
    },
    {
      title: t('name'),
      dataIndex: 'name',
      key: 'name',
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (value) => <span className="font-medium">{value}</span>,
    },
    {
      title: t('description'),
      dataIndex: 'description',
      key: 'description',
      render: (value) =>
        value ? (
          <Typography.Paragraph
            className="mb-0 max-w-xl"
            ellipsis={{ rows: 2, expandable: true, symbol: t('more') }}
          >
            {value}
          </Typography.Paragraph>
        ) : (
          <Typography.Text type="secondary">-</Typography.Text>
        ),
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
    <div className="space-y-5">
      <div className="overflow-hidden rounded-3xl border border-emerald-100 bg-gradient-to-br from-slate-950 via-emerald-950 to-teal-800 p-6 text-white shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm text-emerald-50 ring-1 ring-white/15">
              <AppstoreOutlined />
              {t('collectionStructure')}
            </div>
            <h1 className="mb-2 text-3xl font-bold tracking-tight">
              {t('sectionsTitle')}
            </h1>
            <p className="mb-0 max-w-3xl text-sm leading-6 text-emerald-50/90">
              {t('sectionsHelper')}
            </p>
          </div>
          <Space wrap>
            <Button icon={<ReloadOutlined />} onClick={loadSections} loading={loading}>
              {t('refresh')}
            </Button>
            {!isLibrarian && (
              <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
                {t('addSection')}
              </Button>
            )}
          </Space>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="rounded-2xl border-slate-100">
          <Statistic title={t('totalSections')} value={total} prefix={<AppstoreOutlined />} />
        </Card>
        <Card className="rounded-2xl border-slate-100">
          <Statistic title={t('visibleNow')} value={filteredSections.length} />
        </Card>
        <Card className="rounded-2xl border-slate-100">
          <Statistic title={t('withDescriptions')} value={sectionsWithDescriptions} />
        </Card>
      </div>

      <Card className="rounded-2xl border-slate-100 shadow-sm">
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <Input
            allowClear
            className="max-w-xl"
            placeholder={t('searchSections')}
            prefix={<SearchOutlined />}
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
          />
          <Typography.Text type="secondary">
            {filteredSections.length} / {sections.length}
          </Typography.Text>
        </div>
        <Table
          columns={columns}
          dataSource={filteredSections}
          rowKey="id"
          loading={loading}
          pagination={{
            current: page,
            pageSize,
            total: searchText ? filteredSections.length : total,
            showSizeChanger: true,
          }}
          locale={{ emptyText: <Empty description={t('noData')} /> }}
          onChange={handleTableChange}
        />
      </Card>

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
