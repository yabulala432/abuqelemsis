import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Books } from './pages/Books';
import { Sections } from './pages/Sections';
import { Contents } from './pages/Contents';
import { InventoryCounts } from './pages/InventoryCounts';
import { Users } from './pages/Users';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { authService } from './services/auth.service';

const RoleRoute: React.FC<{ roles: string[]; children: React.ReactNode }> = ({ roles, children }) => {
  const user = authService.getCurrentUser();
  if (!user || !roles.includes(user.role)) {
    return <Navigate to="/books" replace />;
  }
  return <>{children}</>;
};

function App() {
  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: '#1890ff',
        },
      }}
    >
      <BrowserRouter>
        <Routes>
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
                <RoleRoute roles={['SUPER_ADMIN', 'ADMIN']}>
                  <Dashboard />
                </RoleRoute>
              }
            />
            <Route path="books" element={<Books />} />
            <Route path="sections" element={<Sections />} />
            <Route path="contents" element={<Contents />} />
            <Route
              path="inventory-counts"
              element={
                <RoleRoute roles={['SUPER_ADMIN', 'ADMIN']}>
                  <InventoryCounts />
                </RoleRoute>
              }
            />
            <Route
              path="users"
              element={
                <RoleRoute roles={['SUPER_ADMIN', 'ADMIN']}>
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
