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
  Drawer,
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
  MenuOutlined,
} from "@ant-design/icons";
import type { MenuProps } from "antd";
import { authService } from "../../services/auth.service";
import { useAppSettings } from "../../contexts/AppSettingsContext";
import { apiService } from "../../services/api.service";

const { Sider, Content } = Layout;

export const DashboardLayout = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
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
      onClick: () => {
        navigate("/dashboard");
        setMobileDrawerOpen(false);
      },
    },
    {
      key: "/books",
      icon: <BookOutlined />,
      label: t("books"),
      onClick: () => {
        navigate("/books");
        setMobileDrawerOpen(false);
      },
    },
    {
      key: "/sections",
      icon: <TagsOutlined />,
      label: t("sections"),
      onClick: () => {
        navigate("/sections");
        setMobileDrawerOpen(false);
      },
    },
    {
      key: "/contents",
      icon: <ReadOutlined />,
      label: t("contents"),
      onClick: () => {
        navigate("/contents");
        setMobileDrawerOpen(false);
      },
    },
    {
      key: "/lending",
      icon: <SwapOutlined />,
      label: t("lending"),
      onClick: () => {
        navigate("/lending");
        setMobileDrawerOpen(false);
      },
    },
    {
      key: "/librarian-journal",
      icon: <CalendarOutlined />,
      label: t("librarianJournal"),
      onClick: () => {
        navigate("/librarian-journal");
        setMobileDrawerOpen(false);
      },
    },
    {
      key: "/librarian-rules",
      icon: <FileTextOutlined />,
      label: t("librarianRules"),
      onClick: () => {
        navigate("/librarian-rules");
        setMobileDrawerOpen(false);
      },
    },
    !isLibrarian && {
      key: "/librarian-serving-assignments",
      icon: <ScheduleOutlined />,
      label: t("servingAssignments"),
      onClick: () => {
        navigate("/librarian-serving-assignments");
        setMobileDrawerOpen(false);
      },
    },
    !isLibrarian && {
      key: "/inventory-counts",
      icon: <FileTextOutlined />,
      label: t("inventoryCounts"),
      onClick: () => {
        navigate("/inventory-counts");
        setMobileDrawerOpen(false);
      },
    },
    !isLibrarian && {
      key: "/users",
      icon: <UserOutlined />,
      label: t("users"),
      onClick: () => {
        navigate("/users");
        setMobileDrawerOpen(false);
      },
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
      onClick: () => {
        setPasswordModalOpen(true);
        setMobileDrawerOpen(false);
      },
    },
    {
      key: "logout",
      icon: <LogoutOutlined />,
      label: t("logout"),
      onClick: () => {
        handleLogout();
        setMobileDrawerOpen(false);
      },
    },
  ];

  // Sidebar content component (reusable for both desktop and mobile)
  const SidebarContent = ({ forceExpanded = false }: { forceExpanded?: boolean }) => {
    const isExpanded = forceExpanded || !collapsed;
    
    return (
      <>
        {/* Header */}
        <div className={`h-16 flex items-center ${isExpanded ? 'justify-between px-4' : 'justify-center'} border-b border-gray-700 flex-shrink-0 overflow-hidden`}>
          {isExpanded && (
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
          {!forceExpanded && (
            <Button
              type="text"
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed(!collapsed)}
              className="text-lg text-white hidden lg:flex"
            />
          )}
        </div>

        {/* Menu */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden">
          <Menu
            theme="dark"
            mode="inline"
            selectedKeys={[location.pathname]}
            items={menuItems}
            className="border-r-0"
            inlineCollapsed={!isExpanded}
          />
        </div>

        {/* User Dropdown */}
        <div className="p-4 border-t border-gray-700 flex-shrink-0">
          <Dropdown menu={{ items: userMenuItems }} placement="topRight">
            <div className={`sidebar-user-trigger flex items-center ${isExpanded ? 'gap-3 p-2' : 'justify-center'} cursor-pointer rounded transition-colors overflow-hidden`}>
              <Avatar
                icon={<UserOutlined />}
                className="sidebar-user-avatar flex-shrink-0"
              />
              {isExpanded && (
                <span className="font-medium text-white truncate">
                  {currentUser?.email}
                </span>
              )}
            </div>
          </Dropdown>
        </div>
      </>
    );
  };

  return (
    <Layout className="min-h-screen">
      {/* Mobile Header - Only visible on mobile */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-14 shadow-md z-[1001] flex items-center justify-between px-4" style={{ background: "#0d3326" }}>
        <Button
          type="text"
          icon={<MenuOutlined style={{ color: "white", fontSize: "18px" }} />}
          onClick={() => setMobileDrawerOpen(true)}
        />
        <div className="flex items-center gap-2">
          <img
            src="/abuqelemsis_logo.png"
            alt="Logo"
            className="w-7 h-7"
          />
          <h1 className="text-white font-bold text-base">
            {t("appName")}
          </h1>
        </div>
        <Dropdown menu={{ items: userMenuItems }} placement="bottomRight">
          <Avatar
            icon={<UserOutlined />}
            className="cursor-pointer"
            style={{ backgroundColor: "#1f8f68" }}
            size="small"
          />
        </Dropdown>
      </div>

      {/* Mobile Drawer - Only for mobile */}
      <Drawer
        placement="left"
        closable={false}
        onClose={() => setMobileDrawerOpen(false)}
        open={mobileDrawerOpen}
        width={280}
        styles={{ 
          body: { padding: 0, background: "#0d3326" },
          header: { background: "#0d3326", borderBottom: "1px solid #1f4d3b" }
        }}
        className="lg:hidden"
      >
        <div className="h-full flex flex-col sidebar-flex-container" style={{ background: "#0d3326" }}>
          <SidebarContent forceExpanded={true} />
        </div>
      </Drawer>

      {/* Desktop Sidebar - Hidden on mobile */}
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        theme="dark"
        width={200}
        collapsedWidth={80}
        className="sidebar-flex-container shadow-lg hidden lg:block"
        style={{
          height: "100vh",
          position: "fixed",
          left: 0,
          top: 0,
          bottom: 0,
          zIndex: 1000,
          transition: "all 0.2s ease",
          overflow: "hidden",
        }}
      >
        <SidebarContent forceExpanded={false} />
      </Sider>

      <Layout
        className="transition-all duration-200"
        style={{
          marginLeft: 0,
        }}
      >
        <div
          className="hidden lg:block transition-all duration-200"
          style={{
            marginLeft: collapsed ? 80 : 200,
          }}
        >
          <Content className="m-6 min-h-[calc(100vh-88px)]">
            <div className="mb-4 flex flex-wrap items-center justify-end gap-2">
              <Space size="small" wrap>
                <span className="hidden sm:inline text-sm">{t("language")}:</span>
                <Select
                  value={language}
                  onChange={(value) => setLanguage(value as "en" | "am")}
                  size="small"
                  style={{ width: 110 }}
                  options={[
                    { value: "en", label: t("english") },
                    { value: "am", label: t("amharic") },
                  ]}
                />
                <span className="hidden sm:inline text-sm">{t("theme")}:</span>
                <Switch
                  checked={themeMode === "dark"}
                  checkedChildren={<span className="text-xs">{t("dark")}</span>}
                  unCheckedChildren={<span className="text-xs">{t("light")}</span>}
                  onChange={(checked) => setThemeMode(checked ? "dark" : "light")}
                  size="small"
                />
              </Space>
            </div>
            <div className="app-main-content p-6 rounded-lg shadow-sm">
              <Outlet />
            </div>
          </Content>
        </div>

        {/* Mobile Content - Full width with top padding for header */}
        <div className="lg:hidden">
          <Content className="mt-14 min-h-[calc(100vh-56px)]">
            <div className="mb-3 mx-3 mt-3 flex flex-wrap items-center justify-end gap-2">
              <Space size="small" wrap>
                <Select
                  value={language}
                  onChange={(value) => setLanguage(value as "en" | "am")}
                  size="small"
                  style={{ width: 90 }}
                  options={[
                    { value: "en", label: "EN" },
                    { value: "am", label: "አማ" },
                  ]}
                />
                <Switch
                  checked={themeMode === "dark"}
                  checkedChildren={<span className="text-xs">{t("dark")}</span>}
                  unCheckedChildren={<span className="text-xs">{t("light")}</span>}
                  onChange={(checked) => setThemeMode(checked ? "dark" : "light")}
                  size="small"
                />
              </Space>
            </div>
            <div className="app-main-content mx-3 mb-3 p-3 rounded-lg shadow-sm">
              <Outlet />
            </div>
          </Content>
        </div>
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
