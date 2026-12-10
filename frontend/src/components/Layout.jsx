import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function Layout() {
  const { user, logout } = useAuth();

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">
          🔗 Encurtador
        </Link>
        {user && (
          <div className="topbar-user">
            <span>Olá, {user.name}</span>
            <button type="button" className="btn btn-secondary" onClick={logout}>
              Sair
            </button>
          </div>
        )}
      </header>
      <main className="container">
        <Outlet />
      </main>
    </>
  );
}
