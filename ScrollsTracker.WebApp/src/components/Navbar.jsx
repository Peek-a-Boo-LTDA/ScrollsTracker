import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { apiFetch } from "../api";
import { chaveSessao } from "../useSessao";
import { Link, NavLink } from "react-router-dom";

import logo from "../assets/logo.png";
import nuvemEsquerda from "../assets/cloud-left.svg";
import nuvemDireita from "../assets/cloud-right.svg";
import Selo from "./Selo";

function Navbar({ sessao }) {
  const menuConta = useRef(null);
  const queryClient = useQueryClient();
  const partes = sessao.email.split("@")[0].split(/[._+-]+/).filter(Boolean);
  const iniciais = (partes.length > 1
    ? partes.slice(0, 2).map((parte) => parte[0]).join("")
    : partes[0]?.slice(0, 2) || "U").toLocaleUpperCase("pt-BR");

  useEffect(() => {
    function fecharAoClicarFora(evento) {
      const menu = menuConta.current;
      if (menu?.open && !menu.contains(evento.target)) menu.open = false;
    }

    document.addEventListener("pointerdown", fecharAoClicarFora);
    return () => document.removeEventListener("pointerdown", fecharAoClicarFora);
  }, []);

  const logout = useMutation({
    mutationFn: async () => {
      const resposta = await apiFetch("/api/conta/logout", { method: "POST" });
      if (!resposta.ok && resposta.status !== 401) throw new Error("Falha ao sair.");
    },
    onSuccess: async () => {
      await queryClient.cancelQueries();
      queryClient.setQueryData(chaveSessao, null);
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== chaveSessao[0] });
    },
  });
  return (
    <header className="app-header">
      <img src={nuvemEsquerda} alt="" aria-hidden="true" className="navbar-nuvem navbar-nuvem-esquerda" />
      <img src={nuvemDireita} alt="" aria-hidden="true" className="navbar-nuvem navbar-nuvem-direita" />
      <div className="page-width navbar-conteudo flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3">
        <Link to="/" className="navbar-marca flex items-center gap-3 font-semibold tracking-tight">
          <img src={logo} alt="" className="size-9 rounded-lg bg-neutral-200 object-contain p-0.5" />
          <span>ScrollsTracker</span>
        </Link>
        <nav aria-label="Navegação principal" className="navbar-principal order-last w-full sm:order-none sm:ml-auto sm:w-auto">
          <ul className="flex flex-wrap items-center gap-1 sm:gap-2">
            <li><NavLink end to="/" className="nav-item">Lançamentos</NavLink></li>
            <li><NavLink to="/biblioteca" className="nav-item">Biblioteca</NavLink></li>
            <li><NavLink to="/importar" className="nav-item">
              {sessao.podeGerenciarObras ? "Importar e exportar" : "Exportar"}
            </NavLink></li>
          </ul>
        </nav>
        <details
          ref={menuConta}
          className="navbar-conta relative ml-auto sm:ml-0"
          onKeyDown={(evento) => {
            if (evento.key !== "Escape" || !evento.currentTarget.open) return;
            const menu = evento.currentTarget;
            menu.open = false;
            menu.querySelector("summary").focus();
          }}
          onBlur={(evento) => {
            if (evento.relatedTarget && !evento.currentTarget.contains(evento.relatedTarget)) {
              evento.currentTarget.open = false;
            }
          }}
        >
          <summary
            aria-label="Menu da conta"
            className="navbar-avatar grid size-10 cursor-pointer list-none place-items-center rounded-full border text-sm font-bold [&::-webkit-details-marker]:hidden"
          >
            <span aria-hidden="true">{iniciais}</span>
          </summary>
          <div className="surface absolute right-0 top-full z-30 mt-2 w-64 max-w-[calc(100vw-2rem)] p-3">
            <div className="border-b border-neutral-700 px-2 pb-3">
              <p className="break-all text-sm font-semibold text-neutral-100">{sessao.email}</p>
              <div className="mt-2">
                <Selo cor={sessao.podeGerenciarObras ? "violeta" : "azul"}>
                  {sessao.podeGerenciarObras ? "Administrador" : "Conta comum"}
                </Selo>
              </div>
            </div>
            {sessao.podeGerenciarContas && (
              <NavLink to="/administracao/contas" className="nav-item mt-2 w-full"
                onClick={() => { menuConta.current.open = false; }}>
                Painel administrativo
              </NavLink>
            )}
            {sessao.podeGerenciarObras && (
              <NavLink to="/diagnostico-fontes" className="nav-item mt-2 w-full"
                onClick={() => { menuConta.current.open = false; }}>
                Diagnóstico das fontes
              </NavLink>
            )}
            <button
              type="button"
              onClick={() => logout.mutate()}
              disabled={logout.isPending}
              className="nav-item mt-2 w-full cursor-pointer disabled:cursor-wait disabled:opacity-60"
            >
              {logout.isPending ? "Saindo..." : "Sair"}
            </button>
            {logout.isError && <p role="alert" className="mt-2 px-2 text-sm text-red-300">Falha ao sair. Tente novamente.</p>}
          </div>
        </details>
      </div>
    </header>
  );
}

export default Navbar;
