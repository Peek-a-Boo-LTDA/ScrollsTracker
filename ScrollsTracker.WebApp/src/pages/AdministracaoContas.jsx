import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, useOutletContext } from "react-router-dom";
import { apiFetch } from "../api";
import { chaveSessao } from "../useSessao";
import Selo from "../components/Selo";

const rota = "/api/admin/contas";

const acoes = {
  promover: {
    titulo: "Tornar administrador",
    detalhe: "Esta conta poderá gerenciar obras e outras contas. A alteração vale a partir do próximo login.",
    sucesso: "Permissão de administrador concedida.",
  },
  rebaixar: {
    titulo: "Remover permissão de administrador",
    detalhe: "Esta conta voltará a ser uma conta comum e precisará entrar novamente.",
    sucesso: "Permissão de administrador removida.",
  },
  excluir: {
    titulo: "Excluir conta",
    detalhe: "A exclusão é definitiva e remove o progresso de leitura e as preferências desta conta. As obras da biblioteca permanecem disponíveis.",
    sucesso: "Conta excluída.",
  },
};

function ConfirmarAcao({ pedido, enviando, erro, onCancelar, onConfirmar }) {
  const dialogo = useRef(null);
  const cancelar = useRef(null);
  useEffect(() => {
    const elemento = dialogo.current;
    elemento.showModal();
    cancelar.current.focus();
    return () => elemento.close();
  }, []);

  const acao = acoes[pedido.tipo];

  return (
    <dialog ref={dialogo} aria-labelledby="acao-conta" aria-describedby="detalhe-acao-conta"
      className="surface m-auto w-[calc(100%-2rem)] max-w-md p-5 text-neutral-100 backdrop:bg-black/70"
      onCancel={(evento) => { evento.preventDefault(); if (!enviando) onCancelar(); }}>
      <h2 id="acao-conta" className="text-lg font-semibold">{acao.titulo}</h2>
      <p className="mt-2 break-all text-sm font-medium">{pedido.conta.email}</p>
      <p id="detalhe-acao-conta" className="mt-2 text-sm text-neutral-300">{acao.detalhe}</p>
      {erro && <p role="alert" className="mt-3 text-sm text-red-300">{erro}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button ref={cancelar} type="button" className="button button-secondary"
          disabled={enviando} onClick={onCancelar}>Cancelar</button>
        <button type="button" disabled={enviando} onClick={onConfirmar}
          className={pedido.tipo === "excluir"
            ? "button border border-red-700 bg-red-900 text-white hover:bg-red-800"
            : "button button-primary"}>
          {enviando ? "Salvando..." : pedido.tipo === "excluir" ? "Excluir conta" : "Confirmar"}
        </button>
      </div>
    </dialog>
  );
}

function AdministracaoContas() {
  const { email, podeGerenciarContas } = useOutletContext();
  const queryClient = useQueryClient();
  const [termo, setTermo] = useState("");
  const [filtro, setFiltro] = useState({ email: "", pagina: 1 });
  const [pedido, setPedido] = useState(null);
  const [mensagem, setMensagem] = useState("");
  const chaveContas = ["administracao-contas", email];

  async function exigirSucesso(resposta, alternativa) {
    if (resposta.ok) return;
    if (resposta.status === 401 || resposta.status === 403) {
      void queryClient.invalidateQueries({ queryKey: chaveSessao });
    }
    const corpo = await resposta.json().catch(() => null);
    throw new Error(corpo?.mensagem ?? alternativa);
  }

  const contas = useQuery({
    queryKey: [...chaveContas, filtro],
    enabled: podeGerenciarContas,
    retry: false,
    queryFn: async ({ signal }) => {
      const resposta = await apiFetch(`${rota}?${new URLSearchParams(filtro)}`, { signal });
      await exigirSucesso(resposta, "Não foi possível carregar as contas.");
      return resposta.json();
    },
  });

  const alteracao = useMutation({
    mutationFn: async ({ tipo, conta }) => {
      const caminho = `${rota}/${encodeURIComponent(conta.id)}`;
      const resposta = tipo === "excluir"
        ? await apiFetch(caminho, { method: "DELETE" })
        : await apiFetch(`${caminho}/administrador`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ administrador: tipo === "promover" }),
        });
      await exigirSucesso(resposta, "Não foi possível alterar a conta.");
    },
    onSuccess: async (_, { tipo }) => {
      setPedido(null);
      setMensagem(acoes[tipo].sucesso);
      await queryClient.invalidateQueries({ queryKey: chaveContas });
    },
  });

  function preparar(tipo, conta) {
    alteracao.reset();
    setMensagem("");
    setPedido({ tipo, conta });
  }

  if (!podeGerenciarContas) return <Navigate to="/biblioteca" replace />;

  return (
    <section className="page-width page-content">
      <div>
        <h1 className="page-title">Painel administrativo</h1>
        <p className="mt-1 text-sm text-neutral-300">Gerencie contas e permissões.</p>
      </div>
      <form className="surface filter-bar" onSubmit={(evento) => {
        evento.preventDefault();
        setFiltro({ email: termo.trim(), pagina: 1 });
      }}>
        <input type="search" aria-label="Buscar conta por e-mail" placeholder="Buscar por e-mail..."
          maxLength={256} className="field min-w-0 flex-1 basis-52" value={termo}
          onChange={(evento) => {
            setTermo(evento.target.value);
            if (!evento.target.value) setFiltro({ email: "", pagina: 1 });
          }} />
        <button type="submit" className="button button-secondary">Buscar</button>
      </form>
      {mensagem && <p role="status" className="text-sm text-neutral-200">{mensagem}</p>}
      {contas.isPending && <p role="status" className="surface empty-state">Carregando contas...</p>}
      {contas.isError && <div role="alert" className="surface flex flex-wrap items-center gap-3 p-4">
        <p className="text-sm text-red-300">{contas.error.message}</p>
        <button type="button" className="button button-secondary" onClick={() => contas.refetch()}>Tentar novamente</button>
      </div>}
      {contas.data?.contas.length === 0 && <p className="surface empty-state">Nenhuma conta encontrada.</p>}
      {contas.data?.contas.length > 0 && (
        <ul aria-label="Contas cadastradas" className="surface divide-y divide-neutral-700">
          {contas.data.contas.map((conta) => (
            <li key={conta.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0 flex-1 basis-52">
                <p className="break-all font-semibold text-neutral-100">{conta.email}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Selo cor={conta.administrador ? "violeta" : "azul"}>
                    {conta.administrador ? "Administrador" : "Conta comum"}
                  </Selo>
                  {conta.propriaConta && <span className="text-xs text-neutral-300">Sua conta</span>}
                </div>
              </div>
              {!conta.propriaConta && (
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="button button-secondary" disabled={alteracao.isPending}
                    onClick={() => preparar(conta.administrador ? "rebaixar" : "promover", conta)}>
                    {conta.administrador ? "Remover permissão" : "Tornar administrador"}
                  </button>
                  <button type="button" className="button border border-red-900 text-red-300 hover:bg-red-950"
                    disabled={alteracao.isPending} onClick={() => preparar("excluir", conta)}>Excluir</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {contas.data?.paginas > 1 && (
        <nav aria-label="Páginas de contas" className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" className="button button-secondary" disabled={contas.data.pagina <= 1}
            onClick={() => setFiltro({ ...filtro, pagina: contas.data.pagina - 1 })}>Anterior</button>
          <span className="text-sm text-neutral-300">Página {contas.data.pagina} de {contas.data.paginas}</span>
          <button type="button" className="button button-secondary" disabled={contas.data.pagina >= contas.data.paginas}
            onClick={() => setFiltro({ ...filtro, pagina: contas.data.pagina + 1 })}>Próxima</button>
        </nav>
      )}
      {pedido && <ConfirmarAcao pedido={pedido} enviando={alteracao.isPending}
        erro={alteracao.error?.message} onCancelar={() => setPedido(null)}
        onConfirmar={() => alteracao.mutate(pedido)} />}
    </section>
  );
}

export default AdministracaoContas;
