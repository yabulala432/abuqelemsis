import { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Layout, Menu, Avatar, Dropdown, Button } from 'antd';
import {
  DashboardOutlined,
  BookOutlined,
  TagsOutlined,
  ReadOutlined,
  FileTextOutlined,
  UserOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
} from '@ant-design/icons';
import type { MenuProps } from 'antd';
import { authService } from '../../services/auth.service';

const { Header, Sider, Content } = Layout;

export const DashboardLayout = () => {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const currentUser = authService.getCurrentUser();
  const role = currentUser?.role;
  const isLibrarian = role === 'LIBRARIAN';

  const menuItems = [
    !isLibrarian && {
      key: '/dashboard',
      icon: <DashboardOutlined />,
      label: 'Dashboard',
      onClick: () => navigate('/dashboard'),
    },
    {
      key: '/books',
      icon: <BookOutlined />,
      label: 'Books',
      onClick: () => navigate('/books'),
    },
    {
      key: '/sections',
      icon: <TagsOutlined />,
      label: 'Sections',
      onClick: () => navigate('/sections'),
    },
    {
      key: '/contents',
      icon: <ReadOutlined />,
      label: 'Contents',
      onClick: () => navigate('/contents'),
    },
    !isLibrarian && {
      key: '/inventory-counts',
      icon: <FileTextOutlined />,
      label: 'Inventory Counts',
      onClick: () => navigate('/inventory-counts'),
    },
    !isLibrarian && {
      key: '/users',
      icon: <UserOutlined />,
      label: 'Users',
      onClick: () => navigate('/users'),
    },
  ].filter(Boolean) as MenuProps['items'];

  const handleLogout = () => {
    authService.logout();
    navigate('/login');
  };

  const userMenuItems: MenuProps['items'] = [
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: 'Logout',
      onClick: handleLogout,
    },
  ];

  return (
    <Layout className="min-h-screen">
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        className="shadow-lg"
        style={{
          overflow: 'auto',
          height: '100vh',
          position: 'fixed',
          left: 0,
          top: 0,
          bottom: 0,
        }}
      >
        <div className="h-16 flex items-center justify-center border-b border-gray-700">
          <h1 className="text-white font-bold text-lg">
            {collapsed ? 'LMS' : 'Library System'}
          </h1>
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          className="border-r-0"
        />
      </Sider>
      <Layout style={{ marginLeft: collapsed ? 80 : 200, transition: 'margin-left 0.2s' }}>
        <Header className="bg-white shadow-sm px-6 flex items-center justify-between sticky top-0 z-10">
          <Button
            type="text"
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={() => setCollapsed(!collapsed)}
            className="text-lg"
          />
          <Dropdown menu={{ items: userMenuItems }} placement="bottomRight">
            <div className="flex items-center gap-2 cursor-pointer">
              <Avatar icon={<UserOutlined />} className="bg-blue-500" />
              <span className="font-medium">{currentUser?.email}</span>
            </div>
          </Dropdown>
        </Header>
        <Content className="m-6 p-6 bg-white rounded-lg shadow-sm min-h-[calc(100vh-88px)]">
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
};
