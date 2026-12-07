import React from 'react';
import { CalendarRange, Users, FileSpreadsheet, AlertTriangle, Archive, Trash2, ClipboardCheck } from 'lucide-react';

export type TabType = 'geral' | 'equipes' | 'alteracoes' | 'justificativas' | 'arquivadas' | 'frequencia';

interface TabsNavigationProps {
  activeTab: TabType;
  onChangeTab: (tab: TabType) => void;
  onZerarGrade: () => void;
}

export const TabsNavigation: React.FC<TabsNavigationProps> = ({
  activeTab,
  onChangeTab,
  onZerarGrade,
}) => {
  const tabs = [
    { id: 'geral', label: 'Escala Geral (Diurno e Noturno)', icon: CalendarRange },
    { id: 'equipes', label: 'Configurar Equipes (A, B, C, D)', icon: Users },
    { id: 'alteracoes', label: 'Afastamentos / Férias / EAP', icon: FileSpreadsheet },
    { id: 'justificativas', label: 'Justificativas de Alterações', icon: AlertTriangle },
    { id: 'arquivadas', label: 'Escalas Arquivadas', icon: Archive },
    { id: 'frequencia', label: 'Controle de Frequência (1/2 DA e AA)', icon: ClipboardCheck },
  ] as const;

  return (
    <div className="bg-[#222744] p-1.5 rounded-lg flex flex-wrap items-center gap-1.5 mb-2 shadow-inner border border-[#2e3559]">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onChangeTab(tab.id as TabType)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-all cursor-pointer ${
              isActive
                ? 'bg-[#ff7043] text-white shadow-sm'
                : 'text-[#b0b9db] hover:bg-[#2e3559] hover:text-white'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {tab.label}
          </button>
        );
      })}

      <div className="ml-auto">
        <button
          onClick={onZerarGrade}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold text-red-400 hover:text-white hover:bg-red-600/80 border border-red-500/40 transition-colors cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Zerar Grade da Escala
        </button>
      </div>
    </div>
  );
};
