import { useState } from "react";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import {
  Layout,
  Menu,
  Avatar,
  Dropdown,
  Button,
  Select,
  Switch,
  Space,
  Modal,
  Form,
  Input,
  message,
} from "antd";
import {
  DashboardOutlined,
  BookOutlined,
  TagsOutlined,
  ReadOutlined,
  FileTextOutlined,
  CalendarOutlined,
  ScheduleOutlined,
  SwapOutlined,
  UserOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
} from "@ant-design/icons";
import type { MenuProps } from "antd";
import { authService } from "../../services/auth.service";
import { useAppSettings } from "../../contexts/AppSettingsContext";
import { apiService } from "../../services/api.service";

const { Sider, Content } = Layout;

export const DashboardLayout = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [passwordForm] = Form.useForm();
  const navigate = useNavigate();
  const location = useLocation();
  const { language, setLanguage, themeMode, setThemeMode, t } =
    useAppSettings();
  const currentUser = authService.getCurrentUser();
  const role = currentUser?.role;
  const isLibrarian = role === "LIBRARIAN";

  const menuItems = [
    !isLibrarian && {
      key: "/dashboard",
      icon: <DashboardOutlined />,
      label: t("dashboard"),
      onClick: () => navigate("/dashboard"),
    },
    {
      key: "/books",
      icon: <BookOutlined />,
      label: t("books"),
      onClick: () => navigate("/books"),
    },
    {
      key: "/sections",
      icon: <TagsOutlined />,
      label: t("sections"),
      onClick: () => navigate("/sections"),
    },
    {
      key: "/contents",
      icon: <ReadOutlined />,
      label: t("contents"),
      onClick: () => navigate("/contents"),
    },
    {
      key: "/lending",
      icon: <SwapOutlined />,
      label: t("lending"),
      onClick: () => navigate("/lending"),
    },
    {
      key: "/librarian-journal",
      icon: <CalendarOutlined />,
      label: t("librarianJournal"),
      onClick: () => navigate("/librarian-journal"),
    },
    {
      key: "/librarian-rules",
      icon: <FileTextOutlined />,
      label: t("librarianRules"),
      onClick: () => navigate("/librarian-rules"),
    },
    !isLibrarian && {
      key: "/librarian-serving-assignments",
      icon: <ScheduleOutlined />,
      label: t("servingAssignments"),
      onClick: () => navigate("/librarian-serving-assignments"),
    },
    !isLibrarian && {
      key: "/inventory-counts",
      icon: <FileTextOutlined />,
      label: t("inventoryCounts"),
      onClick: () => navigate("/inventory-counts"),
    },
    !isLibrarian && {
      key: "/users",
      icon: <UserOutlined />,
      label: t("users"),
      onClick: () => navigate("/users"),
    },
  ].filter(Boolean) as MenuProps["items"];

  const handleLogout = () => {
    authService.logout();
    navigate("/login");
  };

  const handleChangePassword = async () => {
    try {
      const values = await passwordForm.validateFields();
      await apiService.changePassword({
        current_password: values.current_password,
        new_password: values.new_password,
        confirm_password: values.confirm_password,
      });
      message.success(t("passwordUpdated"));
      setPasswordModalOpen(false);
      passwordForm.resetFields();
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : t("passwordUpdateFailed"),
      );
    }
  };

  const userMenuItems: MenuProps["items"] = [
    {
      key: "change-password",
      label: t("changePassword"),
      onClick: () => setPasswordModalOpen(true),
    },
    {
      key: "logout",
      icon: <LogoutOutlined />,
      label: t("logout"),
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
            <div className="flex items-center gap-2 overflow-hidden">
              <img
                src="/abuqelemsis_logo.png"
                alt="Logo"
                className="w-8 h-8 flex-shrink-0"
              />
              <h1 className="text-white font-bold text-lg truncate mr-2">
                {t("appName")}
              </h1>
            </div>
          )}
          {collapsed && (
            <img
              src="/abuqelemsis_logo.png"
              alt="Logo"
              className="w-8 h-8 mx-auto"
            />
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
            <div className="sidebar-user-trigger flex items-center gap-3 cursor-pointer p-2 rounded transition-colors overflow-hidden">
              <Avatar
                icon={<UserOutlined />}
                className="sidebar-user-avatar flex-shrink-0"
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
        <Content className="m-6 min-h-[calc(100vh-88px)]">
          <div className="mb-4 flex items-center justify-end">
            <Space size="middle">
              <span>{t("language")}:</span>
              <Select
                value={language}
                onChange={(value) => setLanguage(value as "en" | "am")}
                style={{ width: 130 }}
                options={[
                  { value: "en", label: t("english") },
                  { value: "am", label: t("amharic") },
                ]}
              />
              <span>{t("theme")}:</span>
              <Switch
                checked={themeMode === "dark"}
                checkedChildren={t("dark")}
                unCheckedChildren={t("light")}
                onChange={(checked) => setThemeMode(checked ? "dark" : "light")}
              />
            </Space>
          </div>
          <div className="app-main-content p-6 rounded-lg shadow-sm">
            <Outlet />
          </div>
        </Content>
      </Layout>
      <Modal
        title={t("changePassword")}
        open={passwordModalOpen}
        onOk={handleChangePassword}
        onCancel={() => {
          setPasswordModalOpen(false);
          passwordForm.resetFields();
        }}
        okText={t("save")}
        cancelText={t("cancel")}
      >
        <Form form={passwordForm} layout="vertical">
          <Form.Item
            name="current_password"
            label={t("currentPassword")}
            rules={[{ required: true, message: t("enterCurrentPassword") }]}
          >
            <Input.Password />
          </Form.Item>
          <Form.Item
            name="new_password"
            label={t("newPassword")}
            rules={[
              { required: true, message: t("enterNewPassword") },
              { min: 6, message: t("passwordMin6") },
            ]}
          >
            <Input.Password />
          </Form.Item>
          <Form.Item
            name="confirm_password"
            label={t("confirmPassword")}
            rules={[{ required: true, message: t("confirmNewPassword") }]}
          >
            <Input.Password />
          </Form.Item>
        </Form>
      </Modal>
    </Layout>
  );
};
