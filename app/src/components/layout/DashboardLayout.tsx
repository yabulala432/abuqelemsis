import { useState } from "react";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { Layout, Menu, Avatar, Dropdown, Button } from "antd";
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
} from "@ant-design/icons";
import type { MenuProps } from "antd";
import { authService } from "../../services/auth.service";

const { Header, Sider, Content } = Layout;

export const DashboardLayout = () => {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const currentUser = authService.getCurrentUser();
  const role = currentUser?.role;
  const isLibrarian = role === "LIBRARIAN";

  const menuItems = [
    !isLibrarian && {
      key: "/dashboard",
      icon: <DashboardOutlined />,
      label: "Dashboard",
      onClick: () => navigate("/dashboard"),
    },
    {
      key: "/books",
      icon: <BookOutlined />,
      label: "Books",
      onClick: () => navigate("/books"),
    },
    {
      key: "/sections",
      icon: <TagsOutlined />,
      label: "Sections",
      onClick: () => navigate("/sections"),
    },
    {
      key: "/contents",
      icon: <ReadOutlined />,
      label: "Contents",
      onClick: () => navigate("/contents"),
    },
    !isLibrarian && {
      key: "/inventory-counts",
      icon: <FileTextOutlined />,
      label: "Inventory Counts",
      onClick: () => navigate("/inventory-counts"),
    },
    !isLibrarian && {
      key: "/users",
      icon: <UserOutlined />,
      label: "Users",
      onClick: () => navigate("/users"),
    },
  ].filter(Boolean) as MenuProps["items"];

  const handleLogout = () => {
    authService.logout();
    navigate("/login");
  };

  const userMenuItems: MenuProps["items"] = [
    {
      key: "logout",
      icon: <LogoutOutlined />,
      label: "Logout",
      onClick: handleLogout,
    },
  ];

  return (
    <Layout className="min-h-screen">
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        theme="dark"
        // Add the class here
        className="sidebar-flex-container shadow-lg"
        style={{
          height: "100vh",
          position: "fixed",
          left: 0,
          top: 0,
          bottom: 0,
          zIndex: 1000,
        }}
      >
        {/* 1. Header - Fixed height */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-gray-700 flex-shrink-0">
          {!collapsed && (
            <h1 className="text-white font-bold text-lg truncate mr-2">
              Abuqelemsis
            </h1>
          )}
          <Button
            type="text"
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={() => setCollapsed(!collapsed)}
            className="text-lg text-white"
          />
        </div>

        {/* 2. Menu - Grows to fill space */}
        <div style={{ flex: 1, overflowY: "auto", overflowX: "hidden" }}>
          <Menu
            theme="dark"
            mode="inline"
            selectedKeys={[location.pathname]}
            items={menuItems}
            className="border-r-0"
          />
        </div>

        {/* 3. User Dropdown - Stays at bottom because of flex: 1 above */}
        <div className="p-4 border-t border-gray-700 flex-shrink-0">
          <Dropdown menu={{ items: userMenuItems }} placement="topRight">
            <div className="flex items-center gap-3 cursor-pointer hover:bg-gray-800 p-2 rounded transition-colors overflow-hidden">
              <Avatar
                icon={<UserOutlined />}
                className="bg-blue-500 flex-shrink-0"
              />
              {!collapsed && (
                <span className="font-medium text-white truncate">
                  {currentUser?.email}
                </span>
              )}
            </div>
          </Dropdown>
        </div>
      </Sider>
      <Layout
        style={{
          marginLeft: collapsed ? 80 : 200,
          transition: "margin-left 0.2s",
        }}
      >
        <Content className="m-6 p-6 bg-white rounded-lg shadow-sm min-h-[calc(100vh-88px)]">
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
};
