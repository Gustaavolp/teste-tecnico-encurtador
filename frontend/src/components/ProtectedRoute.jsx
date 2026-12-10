import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../AuthContext';

// Só renderiza as rotas filhas se houver usuário logado; senão manda para /login.
export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  if (loading) return <p className="muted">Carregando...</p>;
  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
}
