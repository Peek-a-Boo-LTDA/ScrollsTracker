import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useOutletContext } from "react-router-dom";
import { apiFetch } from "../api";

async function baixarObras() {
  const resposta = await apiFetch("/api/ScrollsTracker/exportar-obras");
  if (!resposta.ok) throw new Error("Não foi possível exportar as obras. Tente novamente.");

  const url = URL.createObjectURL(await resposta.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = "obras.json";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function importarObras(arquivo) {
  let dados;
  try {
    dados = JSON.parse(await arquivo.text());
  } catch {
    throw new Error("Selecione um arquivo JSON válido.");
  }
  if (!Array.isArray(dados) || dados.length === 0) {
    throw new Error("O arquivo precisa conter uma lista de obras.");
  }

  const resposta = await apiFetch("/api/ScrollsTracker/importar-obras", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dados),
  });
  if (resposta.status === 403) throw new Error("Somente administradores podem importar obras.");
  if (!resposta.ok) {
    const erro = await resposta.json().catch(() => null);
    throw new Error(erro?.mensagem ?? "Não foi possível importar as obras. Confira o arquivo e tente novamente.");
  }
  return resposta.json();
}

function ImportarObra() {
  const { podeGerenciarObras } = useOutletContext();
  const queryClient = useQueryClient();
  const campoArquivo = useRef(null);
  const [arquivo, setArquivo] = useState(null);
  const exportacao = useMutation({ mutationFn: baixarObras });
  const importacao = useMutation({
    mutationFn: importarObras,
    onSuccess: async () => {
      setArquivo(null);
      if (campoArquivo.current) campoArquivo.current.value = "";
      await Promise.all(["obras", "lancamentos", "obra", "continuar-lendo"].map((chave) =>
        queryClient.invalidateQueries({ queryKey: [chave] })
      ));
    },
  });

  return (
    <section className="page-width page-content">
      <div className="mx-auto grid w-full max-w-xl gap-4">
        <h1 className="page-title">{podeGerenciarObras ? "Importar e exportar obras" : "Exportar obras"}</h1>

        <section className="surface grid gap-3 p-5 sm:p-6">
          {podeGerenciarObras && <h2 className="text-lg font-semibold">Exportar obras</h2>}
          <p className="text-sm text-neutral-300">Baixe a biblioteca em JSON, com o progresso de leitura da sua conta.</p>
          <button type="button" className="button button-primary justify-self-start"
            onClick={() => exportacao.mutate()} disabled={exportacao.isPending}>
            {exportacao.isPending ? "Preparando arquivo..." : "Baixar obras.json"}
          </button>
          {exportacao.isSuccess && <p role="status" className="text-sm text-neutral-300">Download iniciado.</p>}
          {exportacao.isError && <p role="alert" className="text-sm text-red-300">{exportacao.error.message}</p>}
        </section>

        {podeGerenciarObras && (
          <form className="surface grid gap-3 p-5 sm:p-6" onSubmit={(evento) => {
            evento.preventDefault();
            if (arquivo && !importacao.isPending) importacao.mutate(arquivo);
          }}>
            <h2 className="text-lg font-semibold">Importar obras</h2>
            <label className="grid gap-2 text-sm text-neutral-300">
              Arquivo JSON
              <input ref={campoArquivo} type="file" accept=".json,application/json" required
                className="block w-full text-sm text-neutral-300 file:mr-3 file:cursor-pointer file:rounded-lg
                  file:border-0 file:bg-neutral-200 file:px-3 file:py-2 file:font-semibold file:text-neutral-950"
                disabled={importacao.isPending} onChange={(evento) => {
                  setArquivo(evento.target.files[0] ?? null);
                  importacao.reset();
                }} />
            </label>
            <button type="submit" className="button button-secondary justify-self-start"
              disabled={!arquivo || importacao.isPending}>
              {importacao.isPending ? "Importando..." : "Importar obras"}
            </button>
            {importacao.isSuccess && (
              <p role="status" className="text-sm text-neutral-300">{importacao.data === 1
                ? "1 obra processada." : `${importacao.data} obras processadas.`}</p>
            )}
            {importacao.isError && <p role="alert" className="text-sm text-red-300">{importacao.error.message}</p>}
          </form>
        )}
      </div>
    </section>
  );
}

export default ImportarObra;
