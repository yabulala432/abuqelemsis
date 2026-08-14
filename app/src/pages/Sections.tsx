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
  Pagination,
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
          <Tag className="text-slate-500 bg-slate-100 border-slate-200">{t('unsorted')}</Tag>
        ) : (
          <Tag color="green">{value}</Tag>
        ),
    },
    {
      title: t('name'),
      dataIndex: 'name',
      key: 'name',
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (value) => <span className="font-medium text-slate-950">{value}</span>,
    },
    {
      title: t('description'),
      dataIndex: 'description',
      key: 'description',
      render: (value) =>
        value ? (
          <Typography.Paragraph
            className="mb-0 max-w-xl text-slate-600"
            ellipsis={{ rows: 2, expandable: true, symbol: t('more') }}
          >
            {value}
          </Typography.Paragraph>
        ) : (
          <Typography.Text type="secondary" className="text-slate-400">-</Typography.Text>
        ),
    },
    ...(!isLibrarian
      ? [
          {
            title: t('actions'),
            key: 'actions',
            width: 180,
            render: (_: unknown, record: Section) => (
              <Space>
                <Button
                  type="link"
                  size="small"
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
                  <Button type="link" size="small" danger icon={<DeleteOutlined />}>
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
      <div className="overflow-hidden rounded-3xl border border-emerald-100 bg-gradient-to-br from-slate-950 via-emerald-950 to-teal-800 p-4 sm:p-6 text-white shadow-sm">
        <div className="flex flex-col gap-3 sm:gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-2 sm:mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-2.5 py-0.5 sm:px-3 sm:py-1 text-xs sm:text-sm text-emerald-50 ring-1 ring-white/15">
              <AppstoreOutlined />
              {t('collectionStructure')}
            </div>
            <h1 className="mb-1 sm:mb-2 text-2xl sm:text-3xl font-bold tracking-tight">
              {t('sectionsTitle')}
            </h1>
            <p className="mb-0 max-w-3xl text-xs sm:text-sm leading-5 sm:leading-6 text-emerald-50/90">
              {t('sectionsHelper')}
            </p>
          </div>
          <Space wrap size="small" className="w-full sm:w-auto">
            <Button icon={<ReloadOutlined />} onClick={loadSections} loading={loading} ghost size="small">
              <span className="hidden sm:inline">{t('refresh')}</span>
            </Button>
            {!isLibrarian && (
              <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd} size="small">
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
        <div className="mb-3 sm:mb-4 flex flex-col gap-2 sm:gap-3 lg:flex-row lg:items-center lg:justify-between">
          <Input
            allowClear
            className="max-w-xl"
            placeholder={t('searchSections')}
            prefix={<SearchOutlined />}
            value={searchText}
            size="small"
            onChange={(event) => {
              setSearchText(event.target.value);
              setPage(1);
            }}
          />
          <Typography.Text type="secondary" className="text-xs sm:text-sm font-medium text-slate-500">
            {filteredSections.length} / {sections.length}
          </Typography.Text>
        </div>
        {/* Mobile Card View */}
        <div className="block lg:hidden space-y-3">
          {loading ? (
            <Card className="rounded-xl">
              <Empty description={t('loading')} />
            </Card>
          ) : filteredSections.length === 0 ? (
            <Card className="rounded-xl">
              <Empty description={t('noData')} />
            </Card>
          ) : (
            <>
              {filteredSections.map((section) => (
                <Card key={section.id} className="rounded-xl shadow-sm hover:shadow-md transition-shadow">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          {section.sheet_index !== null && section.sheet_index !== undefined ? (
                            <Tag color="green" className="text-xs">{section.sheet_index}</Tag>
                          ) : (
                            <Tag className="text-xs text-slate-500 bg-slate-100 border-slate-200">{t('unsorted')}</Tag>
                          )}
                        </div>
                        <h3 className="font-semibold text-base text-slate-950 mb-1">
                          {section.name}
                        </h3>
                        {section.description && (
                          <Typography.Paragraph
                            className="mb-0 text-xs text-slate-600"
                            ellipsis={{ rows: 2, expandable: true, symbol: t('more') }}
                          >
                            {section.description}
                          </Typography.Paragraph>
                        )}
                      </div>
                      {!isLibrarian && (
                        <Space direction="vertical" size="small">
                          <Button
                            type="text"
                            size="small"
                            icon={<EditOutlined />}
                            onClick={() => handleEdit(section)}
                          />
                          <Popconfirm
                            title={t('deleteSectionConfirm')}
                            onConfirm={() => handleDelete(section.id)}
                            okText={t('yes')}
                            cancelText={t('no')}
                          >
                            <Button
                              type="text"
                              size="small"
                              danger
                              icon={<DeleteOutlined />}
                            />
                          </Popconfirm>
                        </Space>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
              {!loading && filteredSections.length > 0 && (
                <div className="flex justify-center pt-6 pb-2">
                  <Pagination
                    size="small"
                    current={page}
                    pageSize={pageSize}
                    total={total}
                    showSizeChanger={false}
                    onChange={(p) => {
                      setPage(p);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    responsive
                  />
                </div>
              )}
            </>
          )}
        </div>

        {/* Desktop Table View */}
        <div className="hidden lg:block">
        <Table
          columns={columns}
          dataSource={filteredSections}
          rowKey="id"
          loading={loading}
          size="small"
          pagination={{
            current: page,
            pageSize,
            total: searchText ? filteredSections.length : total,
            showSizeChanger: true,
            showQuickJumper: true,
            position: ["bottomCenter"],
            showTotal: (total) => (
              <span className="text-xs sm:text-sm font-medium text-slate-500">
                {t("total")}: {total} {t("sections")}
              </span>
            ),
          }}
          locale={{ emptyText: <Empty description={t('noData')} /> }}
          onChange={handleTableChange}
        />
        </div>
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
