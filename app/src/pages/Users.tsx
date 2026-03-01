import { useEffect, useState } from 'react';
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
} from 'antd';
import { PlusOutlined, DeleteOutlined, KeyOutlined } from '@ant-design/icons';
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
      sorter: (a, b) => a.full_name.localeCompare(b.full_name),
    },
    {
      title: t('email'),
      dataIndex: 'email',
      key: 'email',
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
      render: (isActive: boolean) => (
        <Tag color={isActive ? 'green' : 'default'}>
          {isActive ? t('active') : t('inactive')}
        </Tag>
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
      render: (_, record) => (
        <Space>
          <Switch
            checked={record.is_active}
            onChange={() => handleStatusToggle(record.id, record.is_active)}
            disabled={
              (isAdmin && (record.role === 'SUPER_ADMIN' || record.role === 'ADMIN')) ||
              (isSuperAdmin && record.id === currentUser?.id)
            }
            checkedChildren={t('active')}
            unCheckedChildren={t('inactive')}
          />
          {(isSuperAdmin || isAdmin) && (
            <Button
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
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">{t('usersTitle')}</h1>
        {isSuperAdmin && (
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            {t('addUser')}
          </Button>
        )}
      </div>

      <Table
        columns={columns}
        dataSource={users}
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
