import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ConfigProvider, theme } from "antd";
import { Login } from "./pages/Login";
import { Dashboard } from "./pages/Dashboard";
import { Books } from "./pages/Books";
import { Sections } from "./pages/Sections";
import { Contents } from "./pages/Contents";
import { InventoryCounts } from "./pages/InventoryCounts";
import { Users } from "./pages/Users";
import { LibrarianJournal } from "./pages/LibrarianJournal";
import { LibrarianServingAssignments } from "./pages/LibrarianServingAssignments";
import { Lending } from "./pages/Lending";
import { PublicCatalog } from "./pages/PublicCatalog";
import { DashboardLayout } from "./components/layout/DashboardLayout";
import { ProtectedRoute } from "./components/auth/ProtectedRoute";
import { authService } from "./services/auth.service";
import { useAppSettings } from "./contexts/AppSettingsContext";
import LibrarianRules from "./pages/LibrarianRules";

const RoleRoute: React.FC<{ roles: string[]; children: React.ReactNode }> = ({
  roles,
  children,
}) => {
  const user = authService.getCurrentUser();
  if (!user || !roles.includes(user.role)) {
    return <Navigate to="/books" replace />;
  }
  return <>{children}</>;
};

function App() {
  const { themeMode } = useAppSettings();
  const isDarkTheme = themeMode === "dark";

  return (
    <ConfigProvider
      theme={{
        algorithm: isDarkTheme ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: isDarkTheme
          ? {
              colorPrimary: "#2ca678",
              colorBgBase: "#071a13",
              colorBgContainer: "#0d251c",
              colorBgElevated: "#133327",
              colorBorder: "#1f4d3b",
            }
          : {
              colorPrimary: "#0f8a5f",
              colorBgBase: "#f6f7f9",
            },
      }}
    >
      <BrowserRouter>
        <Routes>
          <Route path="/catalog" element={<PublicCatalog />} />
          <Route path="/login" element={<Login />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route
              path="dashboard"
              element={
                <RoleRoute roles={["SUPER_ADMIN", "ADMIN"]}>
                  <Dashboard />
                </RoleRoute>
              }
            />
            <Route path="books" element={<Books />} />
            <Route path="/librarian-rules" element={<LibrarianRules />} />
            <Route path="sections" element={<Sections />} />
            <Route path="contents" element={<Contents />} />
            <Route path="lending" element={<Lending />} />
            <Route path="librarian-journal" element={<LibrarianJournal />} />
            <Route
              path="librarian-serving-assignments"
              element={
                <RoleRoute roles={["SUPER_ADMIN", "ADMIN"]}>
                  <LibrarianServingAssignments />
                </RoleRoute>
              }
            />
            <Route
              path="inventory-counts"
              element={
                <RoleRoute roles={["SUPER_ADMIN", "ADMIN"]}>
                  <InventoryCounts />
                </RoleRoute>
              }
            />
            <Route
              path="users"
              element={
                <RoleRoute roles={["SUPER_ADMIN", "ADMIN"]}>
                  <Users />
                </RoleRoute>
              }
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </ConfigProvider>
  );
}

export default App;
