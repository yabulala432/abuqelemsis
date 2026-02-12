import { Navigate } from 'react-router-dom';
import { authService } from '../../services/auth.service';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const token = authService.getToken();

  if (!token || !authService.isTokenValid(token)) {
    authService.removeToken();
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};
