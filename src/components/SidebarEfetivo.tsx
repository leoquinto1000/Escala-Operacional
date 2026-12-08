import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Policial } from '../types';
import { Users, RotateCw, Plus, Pencil, Trash2, ChevronDown } from 'lucide-react';

interface SidebarEfetivoProps {
  efetivoPM: Policial[];
  pelotoesDisponiveis: string[];
  onCadastrarPM: (pm: Policial) => void;
  onEditarPM: (pm: Policial) => void;
  onRemoverPM: (pm: Policial) => void;
  onRecarregarEfetivo: () => void;
  onNotificar: (mensagem: string, tipo?: 'sucesso' | 'aviso' | 'erro') => void;
}

export const SidebarEfetivo: React.FC<SidebarEfetivoProps> = ({
  efetivoPM,
  pelotoesDisponiveis,
  onCadastrarPM,
  onEditarPM,
  onRemoverPM,
  onRecarregarEfetivo,
  onNotificar,
}) => {
  // Form states
  const [posto, setPosto] = useState('Sd PM');
  const [re, setRe] = useState('');
  const [nome, setNome] = useState('');
  const [cep, setCep] = useState<'sim' | 'nao'>('sim');
  const [pelotao, setPelotao] = useState(pelotoesDisponiveis[0] || '1º Pelotão');

  // Filter states
  const [termoBusca, setTermoBusca] = useState('');
  const [pelotoesFiltro, setPelotoesFiltro] = useState<string[]>(pelotoesDisponiveis);
  const [dropdownFiltroAberto, setDropdownFiltroAberto] = useState(false);
  const pelotoesConhecidosRef = useRef<Set<string>>(new Set(pelotoesDisponiveis));

  useEffect(() => {
    const novos = pelotoesDisponiveis.filter((p) => !pelotoesConhecidosRef.current.has(p));
    if (novos.length > 0) {
      novos.forEach((p) => pelotoesConhecidosRef.current.add(p));
      setPelotoesFiltro((prev) => Array.from(new Set([...prev, ...novos])));
    }
  }, [pelotoesDisponiveis]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const reLimpo = re.trim().toUpperCase();
    const nomeLimpo = nome.trim();
    if (!reLimpo || !nomeLimpo) return;

    const jaExiste = efetivoPM.some((p) => p.re.trim().toUpperCase() === reLimpo);
    if (jaExiste) {
      onNotificar(`Já existe um policial cadastrado com o RE ${reLimpo}.`, 'erro');
      return;
    }

    onCadastrarPM({
      posto,
      re: reLimpo,
      nome: nomeLimpo,
      cep,
      pelotao,
    });

    setRe('');
    setNome('');
    setCep('sim');
    setPelotao('1º Pelotão');
  };

  const alternarPelotaoFiltro = (pel: string) => {
    setPelotoesFiltro((prev) =>
      prev.includes(pel) ? prev.filter((p) => p !== pel) : [...prev, pel]
    );
  };

  const marcarTodosPelotoes = (marcar: boolean) => {
    setPelotoesFiltro(marcar ? pelotoesDisponiveis : []);
  };

  const efetivoFiltrado = useMemo(() => {
    const t = termoBusca.toLowerCase().trim();
    return efetivoPM.filter((pm) => {
      const atendePelotao = pelotoesFiltro.includes(pm.pelotao || '1º Pelotão');
      if (!atendePelotao) return false;

      if (!t) return true;
      const strCompleta = `${pm.posto} ${pm.re} ${pm.nome} ${pm.pelotao}`.toLowerCase();
      return strCompleta.includes(t);
    });
  }, [efetivoPM, termoBusca, pelotoesFiltro]);

  return (
    <aside className="w-80 bg-[#1b203a] border border-[#2e3559] rounded-lg p-3.5 flex flex-col shrink-0 h-full overflow-hidden text-slate-100 shadow-sm">
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#2e3559]">
        <div className="flex items-center gap-1.5">
          <Users className="w-4 h-4 text-sky-400" />
          <h2 className="text-xs font-bold text-white uppercase tracking-wider">Efetivo Geral</h2>
        </div>
        <button
          type="button"
          onClick={onRecarregarEfetivo}
          title="Recarregar e sincronizar banco de efetivo"
          className="text-sky-400 hover:text-sky-300 border border-sky-600/40 hover:border-sky-500 text-[11px] px-2 py-0.5 rounded font-semibold flex items-center gap-1 transition-colors cursor-pointer"
        >
          <RotateCw className="w-3 h-3" /> Atualizar
        </button>
      </div>

      {/* Form de Cadastro Rápido de PM */}
      <form onSubmit={handleSubmit} className="mb-3 bg-[#15192d] p-2 rounded-md border border-[#2e3559]">
        <div className="grid grid-cols-12 gap-1.5">
          <div className="col-span-5">
            <select
              value={posto}
              onChange={(e) => setPosto(e.target.value)}
              className="w-full bg-[#101426] border border-[#2e3559] text-white rounded px-1.5 py-1 text-[11px] focus:outline-hidden focus:border-amber-400"
            >
              <option value="Sd PM">Sd PM</option>
              <option value="Cb PM">Cb PM</option>
              <option value="3º Sgt PM">3º Sgt PM</option>
              <option value="2º Sgt PM">2º Sgt PM</option>
              <option value="1º Sgt PM">1º Sgt PM</option>
              <option value="Subten PM">Subten PM</option>
            </select>
          </div>
          <div className="col-span-7">
            <input
              type="text"
              value={re}
              onChange={(e) => setRe(e.target.value)}
              placeholder="RE (Ex: 240529-6)"
              className="w-full bg-[#101426] border border-[#2e3559] text-white rounded px-1.5 py-1 text-[11px] font-mono focus:outline-hidden focus:border-amber-400"
              required
            />
          </div>

          <div className="col-span-12">
            <input
              type="text"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Nome de Guerra (Ex: TERRA)"
              className="w-full bg-[#101426] border border-[#2e3559] text-white rounded px-1.5 py-1 text-[11px] uppercase focus:outline-hidden focus:border-amber-400"
              required
            />
          </div>

          <div className="col-span-6">
            <select
              value={cep}
              onChange={(e) => setCep(e.target.value as 'sim' | 'nao')}
              className="w-full bg-[#101426] border border-[#2e3559] text-white rounded px-1.5 py-1 text-[11px] focus:outline-hidden focus:border-amber-400"
            >
              <option value="sim">Com CEP</option>
              <option value="nao">Sem CEP</option>
            </select>
          </div>

          <div className="col-span-6">
            <select
              value={pelotao}
              onChange={(e) => setPelotao(e.target.value)}
              className="w-full bg-[#101426] border border-[#2e3559] text-white rounded px-1.5 py-1 text-[11px] focus:outline-hidden focus:border-amber-400"
            >
              {pelotoesDisponiveis.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-12 mt-0.5">
            <button
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold text-[11px] py-1 rounded flex items-center justify-center gap-1 transition-colors cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Cadastrar Policial
            </button>
          </div>
        </div>
      </form>

      {/* Filtros e Busca */}
      <div className="grid grid-cols-2 gap-1.5 mb-2 relative">
        <div className="relative">
          <button
            type="button"
            onClick={() => setDropdownFiltroAberto(!dropdownFiltroAberto)}
            className="w-full bg-[#15192d] border border-[#2e3559] text-slate-200 rounded px-2 py-1 text-[11px] flex items-center justify-between text-left hover:border-slate-500 transition-colors cursor-pointer"
          >
            <span className="truncate">
              {pelotoesFiltro.length === pelotoesDisponiveis.length
                ? 'Pelotões: Todos'
                : pelotoesFiltro.length === 0
                ? 'Pelotões: Nenhum'
                : `Pelotões: (${pelotoesFiltro.length})`}
            </span>
            <ChevronDown className="w-3 h-3 shrink-0 text-slate-400" />
          </button>

          {dropdownFiltroAberto && (
            <div className="absolute top-full left-0 mt-1 w-48 bg-[#101426] border border-[#2e3559] rounded-md shadow-xl p-2 z-30 space-y-1 text-xs">
              <div className="flex items-center justify-between pb-1 mb-1 border-b border-[#2e3559] text-[10px]">
                <button
                  type="button"
                  onClick={() => marcarTodosPelotoes(true)}
                  className="text-amber-400 hover:underline font-semibold"
                >
                  [ Todos ]
                </button>
                <button
                  type="button"
                  onClick={() => marcarTodosPelotoes(false)}
                  className="text-slate-400 hover:underline"
                >
                  [ Nenhum ]
                </button>
              </div>
              {pelotoesDisponiveis.map((p) => {
                const checked = pelotoesFiltro.includes(p);
                return (
                  <label
                    key={p}
                    className="flex items-center gap-2 text-slate-200 hover:bg-[#1b203a] p-1 rounded cursor-pointer text-[11px]"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => alternarPelotaoFiltro(p)}
                      className="rounded bg-[#15192d] border-slate-600 text-amber-500 focus:ring-0"
                    />
                    <span>{p}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <div className="relative">
          <input
            type="text"
            value={termoBusca}
            onChange={(e) => setTermoBusca(e.target.value)}
            placeholder="Filtrar Nome/RE..."
            className="w-full bg-[#15192d] border border-[#2e3559] text-white rounded px-2 py-1 text-[11px] focus:outline-hidden focus:border-amber-400"
          />
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] text-slate-400 pb-1 mb-1.5 border-b border-[#2e3559]/60">
        <span>
          Exibindo: <strong className="text-white">{efetivoFiltrado.length}</strong> de{' '}
          {efetivoPM.length}
        </span>
      </div>

      {/* Lista de Policiais */}
      <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
        {efetivoFiltrado.length === 0 ? (
          <div className="text-center py-6 text-slate-500 text-xs">
            Nenhum policial encontrado com os filtros ativos.
          </div>
        ) : (
          efetivoFiltrado.map((pm) => {
            const isSemCep = pm.cep === 'nao';
            return (
              <div
                key={pm.re}
                className={`p-1.5 rounded border transition-all flex items-center justify-between text-xs ${
                  isSemCep
                    ? 'bg-[#231622] border-l-4 border-l-red-500 border-t-[#2e3559] border-r-[#2e3559] border-b-[#2e3559]'
                    : 'bg-[#15192d] border-[#2e3559] hover:border-[#ff7043] hover:bg-[#252b48]'
                }`}
              >
                <div className="min-w-0 pr-1">
                  <div className="font-semibold text-white truncate text-[11px]">
                    {pm.posto} {pm.re} {pm.nome}
                  </div>
                  <div className="flex items-center gap-1 mt-0.5">
                    {isSemCep ? (
                      <span className="text-[9px] font-bold px-1 rounded bg-red-900/60 text-red-200 border border-red-700/60">
                        Sem CEP
                      </span>
                    ) : (
                      <span className="text-[9px] font-medium px-1 rounded bg-emerald-950/60 text-emerald-300 border border-emerald-800/50">
                        Com CEP
                      </span>
                    )}
                    <span className="text-[9px] px-1 rounded bg-slate-800 text-amber-400 border border-slate-700">
                      {pm.pelotao}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onEditarPM(pm)}
                    title="Editar Policial"
                    className="text-amber-400 hover:text-amber-300 p-1 hover:bg-slate-700/50 rounded transition-colors"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoverPM(pm)}
                    title="Remover Policial"
                    className="text-red-400 hover:text-red-300 p-1 hover:bg-slate-700/50 rounded transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
