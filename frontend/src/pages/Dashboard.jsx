// Implementação do painel: branch feature/painel-links
// Painel com: formulário de criação de link, lista de links (código, URL, total
// de cliques, status ativo/desativado/expirado), ações (copiar, ativar/desativar,
// excluir) e acesso ao gráfico de cliques por dia de cada link.
// Use linksApi (src/api.js) e o componente ErrorMessage para exibir erros.
import { useAuth } from '../AuthContext';

export default function Dashboard() {
  const { user } = useAuth();

  return (
    <div className="card">
      <h1>Meus links</h1>
      <p className="muted">Bem-vindo(a), {user.name}! O painel de links será implementado aqui.</p>
    </div>
  );
}
