import React, { useState } from 'react';
import { Afastamento, Policial } from '../types';
import { FileSpreadsheet, PlusCircle, RotateCw, Trash2, Pencil, X } from 'lucide-react';

interface AfastamentosTabProps {
  efetivoPM: Policial[];
  feriasDados: Afastamento[];
  cursosDados: Afastamento[];
  folgasDados: Afastamento[];
  onAdicionarAfastamento: (categoria: 'ferias' | 'cursos' | 'folgas', afastamento: Afastamento) => void;
  onEditarAfastamento: (categoria: 'ferias' | 'cursos' | 'folgas', index: number) => void;
  onRemoverAfastamento: (categoria: 'ferias' | 'cursos' | 'folgas', index: number) => void;
  onResetarAfastamentosGeral: () => void;
  onNotificar: (mensagem: string, tipo?: 'sucesso' | 'aviso' | 'erro') => void;
}

export const AfastamentosTab: React.FC<AfastamentosTabProps> = ({
  efetivoPM,
  feriasDados,
  cursosDados,
  folgasDados,
  onAdicionarAfastamento,
  onEditarAfastamento,
  onRemoverAfastamento,
  onResetarAfastamentosGeral,
  onNotificar,
}) => {
  const [pmSelect, setPmSelect] = useState('manual');
  const [pmManual, setPmManual] = useState('');
  const [categoria, setCategoria] = useState<'ferias' | 'cursos' | 'folgas'>('ferias');
  const [tipo, setTipo] = useState('');
  const [inicio, setInicio] = useState('');
  const [qtdDias, setQtdDias] = useState('');
  const [termino, setTermino] = useState('');

  const calcularDataTerminoPorDias = (dataIni: string, diasNum: string) => {
    setInicio(dataIni);
    setQtdDias(diasNum);
    const dias = parseInt(diasNum, 10);
    if (dataIni && !isNaN(dias) && dias > 0) {
      const partes = dataIni.split('-');
      if (partes.length === 3) {
        const d = new Date(parseInt(partes[0], 10), parseInt(partes[1], 10) - 1, parseInt(partes[2], 10));
        d.setDate(d.getDate() + dias - 1);
        const anoF = d.getFullYear();
        const mesF = String(d.getMonth() + 1).padStart(2, '0');
        const diaF = String(d.getDate()).padStart(2, '0');
        setTermino(`${anoF}-${mesF}-${diaF}`);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const pmFinal = pmSelect === 'manual' ? pmManual.trim() : pmSelect;
    if (!pmFinal || !tipo.trim() || !inicio || !termino) return;

    if (termino < inicio) {
      onNotificar('A Data de Término não pode ser anterior à Data de Início.', 'erro');
      return;
    }

    onAdicionarAfastamento(categoria, {
      pm: pmFinal,
      tipo: tipo.trim(),
      curso: tipo.trim(),
      inicio,
      termino,
    });

    setPmSelect('manual');
    setPmManual('');
    setTipo('');
    setInicio('');
    setQtdDias('');
    setTermino('');
  };

  const formatarData = (dataIso: string) => {
    if (!dataIso) return '';
    const partes = dataIso.split('-');
    if (partes.length === 3) {
      return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }
    return dataIso;
  };

  const renderTabela = (
    titulo: string,
    corBadge: string,
    categoriaKey: 'ferias' | 'cursos' | 'folgas',
    dados: Afastamento[]
  ) => {
    return (
      <div className="bg-[#15192d] border border-[#2e3559] rounded-lg p-3 flex flex-col h-full shadow-xs">
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#2e3559]">
          <h3 className={`text-xs font-bold uppercase tracking-wider ${corBadge}`}>{titulo}</h3>
          <span className="text-[10px] text-slate-400 font-mono">Total: {dados.length}</span>
        </div>

        <div className="flex-1 overflow-y-auto">
          {dados.length === 0 ? (
            <div className="text-center py-6 text-slate-500 text-xs italic">
              Nenhum registro nesta categoria.
            </div>
          ) : (
            <table className="w-full text-[11px] text-slate-200">
              <thead>
                <tr className="border-b border-[#2e3559] text-slate-400 text-left">
                  <th className="py-1 px-1.5">Policial</th>
                  <th className="py-1 px-1.5">Tipo / Curso</th>
                  <th className="py-1 px-1.5 font-mono">Início</th>
                  <th className="py-1 px-1.5 font-mono">Término</th>
                  <th className="py-1 px-1.5 text-center w-16">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#273154]">
                {dados.map((item, idx) => (
                  <tr key={idx} className="hover:bg-[#1b203a]/60 transition-colors">
                    <td className="py-1.5 px-1.5 font-semibold text-white">{item.pm}</td>
                    <td className="py-1.5 px-1.5 text-slate-300">{item.tipo || item.curso}</td>
                    <td className="py-1.5 px-1.5 font-mono text-amber-400">{formatarData(item.inicio)}</td>
                    <td className="py-1.5 px-1.5 font-mono text-amber-400">{formatarData(item.termino)}</td>
                    <td className="py-1.5 px-1.5 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditarAfastamento(categoriaKey, idx)}
                          title="Editar Afastamento"
                          className="text-amber-400 hover:text-amber-300 p-0.5 hover:bg-slate-700/50 rounded transition-colors"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoverAfastamento(categoriaKey, idx)}
                          title="Remover Afastamento"
                          className="text-red-400 hover:text-red-300 p-0.5 hover:bg-slate-700/50 rounded transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto space-y-3">
      <div className="flex items-center justify-between pb-2 border-b border-[#2e3559]">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-amber-400" />
          <h2 className="text-xs font-bold text-white uppercase tracking-wider">
            Controle de Afastamentos, Férias e Cursos
          </h2>
        </div>

        <button
          type="button"
          onClick={onResetarAfastamentosGeral}
          className="bg-red-950/60 hover:bg-red-900 border border-red-700/60 text-red-300 text-[11px] font-bold px-3 py-1 rounded flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" /> Resetar Afastamentos
        </button>
      </div>

      {/* Formulário de Adicionar Afastamento */}
      <div className="bg-[#15192d] border border-[#2e3559] p-3 rounded-lg shadow-xs">
        <h3 className="text-xs font-bold text-sky-400 flex items-center gap-1.5 mb-2">
          <PlusCircle className="w-3.5 h-3.5" /> Inserir Novo Afastamento / Férias / Curso
        </h3>

        <form onSubmit={handleSubmit} className="grid grid-cols-12 gap-2 text-xs">
          <div className="col-span-12 md:col-span-3">
            <label className="block text-[11px] text-slate-400 mb-1">Policial Cadastrado</label>
            <select
              value={pmSelect}
              onChange={(e) => setPmSelect(e.target.value)}
              className="w-full bg-[#101426] border border-[#2e3559] text-white rounded px-2.5 py-1.5 text-xs focus:outline-hidden focus:border-amber-400"
            >
              <option value="manual">[ Digitar Manualmente ]</option>
              {efetivoPM.map((pm) => (
                <option key={pm.re} value={`${pm.posto} ${pm.re} ${pm.nome}`}>
                  {pm.posto} {pm.re} {pm.nome}
                </option>
              ))}
            </select>
          </div>

          {pmSelect === 'manual' && (
            <div className="col-span-12 md:col-span-3">
              <label className="block text-[11px] text-slate-400 mb-1">Nome Manual / Adido</label>
              <input
                type="text"
                value={pmManual}
                onChange={(e) => setPmManual(e.target.value)}
                placeholder="Ex: Cb PM 123456-7 Silva"
                className="w-full bg-[#101426] border border-[#2e3559] text-white rounded px-2.5 py-1.5 text-xs focus:outline-hidden focus:border-amber-400"
                required
              />
            </div>
          )}

          <div className="col-span-6 md:col-span-2">
            <label className="block text-[11px] text-slate-400 mb-1">Categoria</label>
            <select
              value={categoria}
              onChange={(e) => setCategoria(e.target.value as 'ferias' | 'cursos' | 'folgas')}
              className="w-full bg-[#101426] border border-[#2e3559] text-white rounded px-2.5 py-1.5 text-xs focus:outline-hidden focus:border-amber-400"
            >
              <option value="ferias">Férias / Licença</option>
              <option value="cursos">Cursos / Estágios (EAP/CEP)</option>
              <option value="folgas">Folga Mensal / Restrição</option>
            </select>
          </div>

          <div className="col-span-6 md:col-span-2">
            <label className="block text-[11px] text-slate-400 mb-1">Motivo / Tipo</label>
            <input
              type="text"
              value={tipo}
              onChange={(e) => setTipo(e.target.value)}
              placeholder="Ex: Férias (30d) ou EAP"
              className="w-full bg-[#101426] border border-[#2e3559] text-white rounded px-2.5 py-1.5 text-xs focus:outline-hidden focus:border-amber-400"
              required
            />
          </div>

          <div className="col-span-4 md:col-span-2">
            <label className="block text-[11px] text-slate-400 mb-1">Data Início</label>
            <input
              type="date"
              value={inicio}
              onChange={(e) => calcularDataTerminoPorDias(e.target.value, qtdDias)}
              className="w-full bg-[#101426] border border-[#2e3559] text-white rounded px-2 py-1 text-xs focus:outline-hidden focus:border-amber-400 font-mono"
              required
            />
          </div>

          <div className="col-span-4 md:col-span-1">
            <label className="block text-[11px] text-slate-400 mb-1">Qtd. Dias</label>
            <input
              type="number"
              min="1"
              value={qtdDias}
              onChange={(e) => calcularDataTerminoPorDias(inicio, e.target.value)}
              placeholder="Ex: 30"
              className="w-full bg-[#101426] border border-[#2e3559] text-white rounded px-2 py-1 text-xs focus:outline-hidden focus:border-amber-400 font-mono"
            />
          </div>

          <div className="col-span-4 md:col-span-2">
            <label className="block text-[11px] text-slate-400 mb-1">Data Término</label>
            <input
              type="date"
              value={termino}
              onChange={(e) => setTermino(e.target.value)}
              className="w-full bg-[#101426] border border-[#2e3559] text-white rounded px-2 py-1 text-xs focus:outline-hidden focus:border-amber-400 font-mono"
              required
            />
          </div>

          <div className="col-span-12 flex justify-end mt-1">
            <button
              type="submit"
              className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs px-4 py-1.5 rounded flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" /> Salvar Afastamento
            </button>
          </div>
        </form>
      </div>

      {/* 3 Tabelas de Categorias */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 flex-1 min-h-[350px]">
        {renderTabela('Férias / Licença Prêmio', 'text-sky-400', 'ferias', feriasDados)}
        {renderTabela('Cursos / Estágios (EAP / CEP)', 'text-amber-400', 'cursos', cursosDados)}
        <div className="md:col-span-2">
          {renderTabela('Folgas Mensais / Restrições do Período', 'text-emerald-400', 'folgas', folgasDados)}
        </div>
      </div>
    </div>
  );
};
