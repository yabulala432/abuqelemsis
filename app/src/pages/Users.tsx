import { useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  Select,
  Space,
  message,
  Tag,
  Switch,
  Pagination,
  Card,
  Empty,
  Typography,
} from 'antd';
import { PlusOutlined, DeleteOutlined, KeyOutlined, UserOutlined, MailOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { TablePaginationConfig } from 'antd/es/table/interface';
import { apiService } from '../services/api.service';
import type { User } from '../types/entities';
import dayjs from 'dayjs';
import { authService } from '../services/auth.service';
import { useAppSettings } from '../contexts/AppSettingsContext';

export const Users = () => {
  const { t } = useAppSettings();
  const [users, setUsers] = useState<Omit<User, 'password'>[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [form] = Form.useForm();
  const currentUser = authService.getCurrentUser();
  const isSuperAdmin = currentUser?.role === 'SUPER_ADMIN';
  const isAdmin = currentUser?.role === 'ADMIN';
  const isLibrarian = currentUser?.role === 'LIBRARIAN';

  if (isLibrarian) {
    return <Navigate to="/books" replace />;
  }

  useEffect(() => {
    loadUsers();
  }, [page, pageSize]);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const result = await apiService.getUsersPaged(page, pageSize);
      setUsers(result.data);
      setTotal(result.pagination.total);
    } catch {
      message.error(t('failedLoadUsers'));
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    form.resetFields();
    setModalVisible(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      await apiService.createUser({
        full_name: values.full_name,
        email: values.email,
        password: values.password,
        role: values.role,
      });
      message.success(t('userCreated'));
      setModalVisible(false);
      loadUsers();
    } catch (error) {
      message.error(error instanceof Error ? error.message : t('failedCreateUser'));
    }
  };

  const handleStatusToggle = async (userId: string, currentStatus: boolean) => {
    try {
      await apiService.updateUserStatus(userId, !currentStatus);
      message.success(!currentStatus ? t('userActivated') : t('userDeactivated'));
      loadUsers();
    } catch {
      message.error(t('failedUpdateUserStatus'));
    }
  };

  const handleResetPassword = async (userId: string) => {
    try {
      const result = await apiService.resetUserPassword(userId);
      message.success(t('passwordResetSuccess'));
      Modal.info({
        title: t('defaultPasswordTitle'),
        content: `${t('defaultPassword')}: ${result.default_password}`,
      });
    } catch {
      message.error(t('passwordResetFailed'));
    }
  };

  const handleDeleteUser = async (userId: string) => {
    try {
      await apiService.deleteUser(userId);
      message.success(t('userDeleted'));
      loadUsers();
    } catch {
      message.error(t('failedDeleteUser'));
    }
  };

  const handleTableChange = (pagination: TablePaginationConfig) => {
    const current = pagination.current || 1;
    const size = pagination.pageSize || 10;
    setPage(current);
    setPageSize(size);
  };

  const roleLabel = (role: string) => {
    if (role === 'SUPER_ADMIN') return t('superAdmin');
    if (role === 'ADMIN') return t('admin');
    return t('librarian');
  };

  const columns: ColumnsType<Omit<User, 'password'>> = [
    {
      title: t('fullName'),
      dataIndex: 'full_name',
      key: 'full_name',
      render: (value) => <span className="font-medium text-slate-950">{value}</span>,
      sorter: (a, b) => a.full_name.localeCompare(b.full_name),
    },
    {
      title: t('email'),
      dataIndex: 'email',
      key: 'email',
      render: (value) => <span className="text-slate-600">{value}</span>,
    },
    {
      title: t('role'),
      dataIndex: 'role',
      key: 'role',
      render: (role: string) => (
        <Tag color={role === 'SUPER_ADMIN' ? 'red' : role === 'ADMIN' ? 'blue' : 'gold'}>
          {roleLabel(role)}
        </Tag>
      ),
    },
    {
      title: t('status'),
      dataIndex: 'is_active',
      key: 'is_active',
      render: (isActive: boolean, record) => (
        <Space>
           <Switch
            size="small"
            checked={record.is_active}
            onChange={() => handleStatusToggle(record.id, record.is_active)}
            disabled={
              (isAdmin && (record.role === 'SUPER_ADMIN' || record.role === 'ADMIN')) ||
              (isSuperAdmin && record.id === currentUser?.id)
            }
          />
          <Tag color={isActive ? 'green' : 'default'}>
            {isActive ? t('active') : t('inactive')}
          </Tag>
        </Space>
      ),
    },
    {
      title: t('createdAt'),
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date: string) => dayjs(date).format('MMM DD, YYYY'),
      sorter: (a, b) => dayjs(a.created_at).unix() - dayjs(b.created_at).unix(),
    },
    {
      title: t('actions'),
      key: 'actions',
      width: 120,
      render: (_, record) => (
        <Space>
          {(isSuperAdmin || isAdmin) && (
            <Button
              type="text"
              size="small"
              icon={<KeyOutlined />}
              onClick={() => {
                Modal.confirm({
                  title: t('resetPasswordConfirm'),
                  okText: t('yes'),
                  cancelText: t('no'),
                  onOk: () => handleResetPassword(record.id),
                });
              }}
              disabled={
                (isAdmin && (record.role === 'SUPER_ADMIN' || record.role === 'ADMIN')) ||
                record.id === currentUser?.id
              }
            />
          )}
          {(isSuperAdmin || isAdmin) && (
            <Button
              type="text"
              size="small"
              danger
              icon={<DeleteOutlined />}
              onClick={() => {
                Modal.confirm({
                  title: t('deleteUserConfirm'),
                  okText: t('yes'),
                  okType: 'danger',
                  cancelText: t('no'),
                  onOk: () => handleDeleteUser(record.id),
                });
              }}
              disabled={
                (isAdmin && (record.role === 'SUPER_ADMIN' || record.role === 'ADMIN')) ||
                record.id === currentUser?.id
              }
            />
          )}
        </Space>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-3xl border border-emerald-100 bg-gradient-to-br from-slate-950 via-emerald-950 to-teal-800 p-4 sm:p-6 text-white shadow-sm">
        <div className="flex flex-col gap-3 sm:gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-2 sm:mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-2.5 py-0.5 sm:px-3 sm:py-1 text-xs sm:text-sm text-emerald-50 ring-1 ring-white/15">
              <UserOutlined />
              {t('userManagement')}
            </div>
            <h1 className="mb-1 sm:mb-2 text-2xl sm:text-3xl font-bold tracking-tight">
              {t('usersTitle')}
            </h1>
            <p className="mb-0 max-w-3xl text-xs sm:text-sm leading-5 sm:leading-6 text-emerald-50/90">
              {t('usersHelper')}
            </p>
          </div>
          {isSuperAdmin && (
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd} size="small" className="sm:size-default">
              {t('addUser')}
            </Button>
          )}
        </div>
      </div>

      <Card className="rounded-2xl border-slate-100 shadow-sm">
        {/* Mobile Card View */}
        <div className="block lg:hidden space-y-3">
          {loading ? (
            <Card className="rounded-xl">
              <Empty description={t('loading')} />
            </Card>
          ) : users.length === 0 ? (
            <Card className="rounded-xl">
              <Empty description={t('noData')} />
            </Card>
          ) : (
            <>
              {users.map((user) => (
                <Card key={user.id} className="rounded-xl shadow-sm hover:shadow-md transition-shadow">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Tag color={user.role === 'SUPER_ADMIN' ? 'red' : user.role === 'ADMIN' ? 'blue' : 'gold'} className="text-xs">
                            {roleLabel(user.role)}
                          </Tag>
                          <Tag color={user.is_active ? 'green' : 'default'} className="text-xs">
                            {user.is_active ? t('active') : t('inactive')}
                          </Tag>
                        </div>
                        <h3 className="font-semibold text-base text-slate-950 mb-0.5 truncate">
                          {user.full_name}
                        </h3>
                        <p className="text-xs text-slate-500 mb-0 truncate flex items-center gap-1">
                          <MailOutlined className="text-[10px]" /> {user.email}
                        </p>
                      </div>
                      <div className="flex flex-col gap-2">
                        <Switch
                          size="small"
                          checked={user.is_active}
                          onChange={() => handleStatusToggle(user.id, user.is_active)}
                          disabled={
                            (isAdmin && (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN')) ||
                            (isSuperAdmin && user.id === currentUser?.id)
                          }
                        />
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <span className="text-[10px] text-slate-400">
                        {t('createdAt')}: {dayjs(user.created_at).format('MMM DD, YYYY')}
                      </span>
                      <Space size="small">
                        {(isSuperAdmin || isAdmin) && (
                          <Button
                            size="small"
                            icon={<KeyOutlined />}
                            disabled={
                              (isAdmin && (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN')) ||
                              user.id === currentUser?.id
                            }
                            onClick={() => {
                              Modal.confirm({
                                title: t('resetPasswordConfirm'),
                                okText: t('yes'),
                                cancelText: t('no'),
                                onOk: () => handleResetPassword(user.id),
                              });
                            }}
                          >
                            {t('reset')}
                          </Button>
                        )}
                        {(isSuperAdmin || isAdmin) && (
                          <Button
                            size="small"
                            danger
                            icon={<DeleteOutlined />}
                            disabled={
                              (isAdmin && (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN')) ||
                              user.id === currentUser?.id
                            }
                            onClick={() => {
                              Modal.confirm({
                                title: t('deleteUserConfirm'),
                                okText: t('yes'),
                                okType: 'danger',
                                cancelText: t('no'),
                                onOk: () => handleDeleteUser(user.id),
                              });
                            }}
                          >
                            {t('delete')}
                          </Button>
                        )}
                      </Space>
                    </div>
                  </div>
                </Card>
              ))}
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
            </>
          )}
        </div>

        {/* Desktop Table View */}
        <div className="hidden lg:block">
        <Table
          columns={columns}
          dataSource={users}
          rowKey="id"
          loading={loading}
          size="small"
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: true,
            showQuickJumper: true,
            position: ["bottomCenter"],
            showTotal: (total) => (
              <span className="text-xs sm:text-sm font-medium text-slate-500">
                {t("total")}: {total} {t("usersTitle")}
              </span>
            ),
          }}
          onChange={handleTableChange}
        />
        </div>
      </Card>

      <Modal
        title={t('addUser')}
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={() => setModalVisible(false)}
        okText={t('save')}
        cancelText={t('cancel')}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="full_name"
            label={t('fullName')}
            rules={[{ required: true, message: t('enterFullName') }]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="email"
            label={t('email')}
            rules={[
              { required: true, message: t('enterEmail') },
              { type: 'email', message: t('enterValidEmail') },
            ]}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="password"
            label={t('password')}
            rules={[
              { required: true, message: t('enterPassword') },
              { min: 6, message: t('passwordMin6') },
            ]}
          >
            <Input.Password />
          </Form.Item>
          <Form.Item
            name="role"
            label={t('role')}
            rules={[{ required: true, message: t('selectRole') }]}
          >
            <Select>
              <Select.Option value="ADMIN">{t('admin')}</Select.Option>
              <Select.Option value="SUPER_ADMIN">{t('superAdmin')}</Select.Option>
              <Select.Option value="LIBRARIAN">{t('librarian')}</Select.Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
