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
} from 'antd';
import {
  BookOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  TagsOutlined,
} from '@ant-design/icons';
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
  const [searchText, setSearchText] = useState('');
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

  const filteredContents = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    if (!query) return contents;
    return contents.filter((content) =>
      [content.name, content.description]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query)),
    );
  }, [contents, searchText]);

  const contentsWithDescriptions = useMemo(
    () => contents.filter((content) => Boolean(content.description)).length,
    [contents],
  );

  const columns: ColumnsType<Content> = [
    {
      title: t('name'),
      dataIndex: 'name',
      key: 'name',
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (value) => (
        <div className="flex items-center gap-2">
          <Tag color="green" icon={<TagsOutlined />}>
            {t('content')}
          </Tag>
          <span className="font-medium">{value}</span>
        </div>
      ),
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
    <div className="space-y-5">
      <div className="overflow-hidden rounded-3xl border border-emerald-100 bg-gradient-to-br from-slate-950 via-emerald-950 to-teal-800 p-6 text-white shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm text-emerald-50 ring-1 ring-white/15">
              <BookOutlined />
              {t('collectionTopics')}
            </div>
            <h1 className="mb-2 text-3xl font-bold tracking-tight">
              {t('contentsTitle')}
            </h1>
            <p className="mb-0 max-w-3xl text-sm leading-6 text-emerald-50/90">
              {t('contentsHelper')}
            </p>
          </div>
          <Space wrap>
            <Button icon={<ReloadOutlined />} onClick={loadContents} loading={loading}>
              {t('refresh')}
            </Button>
            {!isLibrarian && (
              <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
                {t('addContent')}
              </Button>
            )}
          </Space>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="rounded-2xl border-slate-100">
          <Statistic title={t('totalContents')} value={total} prefix={<BookOutlined />} />
        </Card>
        <Card className="rounded-2xl border-slate-100">
          <Statistic title={t('visibleNow')} value={filteredContents.length} />
        </Card>
        <Card className="rounded-2xl border-slate-100">
          <Statistic title={t('withDescriptions')} value={contentsWithDescriptions} />
        </Card>
      </div>

      <Card className="rounded-2xl border-slate-100 shadow-sm">
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <Input
            allowClear
            className="max-w-xl"
            placeholder={t('searchContents')}
            prefix={<SearchOutlined />}
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
          />
          <Typography.Text type="secondary">
            {filteredContents.length} / {contents.length}
          </Typography.Text>
        </div>
        <Table
          columns={columns}
          dataSource={filteredContents}
          rowKey="id"
          loading={loading}
          pagination={{
            current: page,
            pageSize,
            total: searchText ? filteredContents.length : total,
            showSizeChanger: true,
          }}
          locale={{ emptyText: <Empty description={t('noData')} /> }}
          onChange={handleTableChange}
        />
      </Card>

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
