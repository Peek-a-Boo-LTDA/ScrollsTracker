const cores = {
  branco: "border-neutral-100 bg-neutral-100 text-neutral-950",
  verde: "border-emerald-700 bg-emerald-950 text-emerald-200",
  azul: "border-sky-700 bg-sky-950 text-sky-200",
  violeta: "border-violet-700 bg-violet-950 text-violet-200",
  ambar: "border-amber-700 bg-amber-950 text-amber-200",
  laranja: "border-orange-700 bg-orange-950 text-orange-200",
  vermelho: "border-red-700 bg-red-950 text-red-200",
  rosa: "border-rose-700 bg-rose-950 text-rose-200",
  turquesa: "border-teal-700 bg-teal-950 text-teal-200",
  neutro: "border-neutral-600 bg-neutral-900 text-neutral-200",
};

function Selo({ cor = "neutro", children }) {
  return (
    <span className={`inline-flex max-w-full rounded-full border px-2 py-1 text-xs font-semibold ${cores[cor]}`}>
      {children}
    </span>
  );
}

export default Selo;
