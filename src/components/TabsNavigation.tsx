import React, { useRef } from 'react';
import {
  CalendarRange,
  Users,
  FileSpreadsheet,
  AlertTriangle,
  Archive,
  Trash2,
  ClipboardCheck,
  LayoutGrid,
} from 'lucide-react';

export type EscalaSubTab = 'geral' | 'equipes' | 'alteracoes' | 'justificativas' | 'arquivadas';
export type TabType = EscalaSubTab | 'frequencia';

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
  const isEscalaGeralActive = activeTab !== 'frequencia';
  const lastEscalaSubTabRef = useRef<EscalaSubTab>('geral');

  if (isEscalaGeralActive) {
    lastEscalaSubTabRef.current = activeTab;
  }

  const subTabs: ReadonlyArray<{
    id: EscalaSubTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'geral', label: 'Grade (Diurno e Noturno)', icon: LayoutGrid },
    { id: 'equipes', label: 'Configurar Equipes (A, B, C, D)', icon: Users },
    { id: 'alteracoes', label: 'Afastamentos / Férias / EAP', icon: FileSpreadsheet },
    { id: 'justificativas', label: 'Justificativas de Alterações', icon: AlertTriangle },
    { id: 'arquivadas', label: 'Escalas Arquivadas', icon: Archive },
  ];

  const handleClickEscalaGeral = () => {
    if (!isEscalaGeralActive) {
      onChangeTab(lastEscalaSubTabRef.current);
    } else if (activeTab !== 'geral') {
      onChangeTab('geral');
    }
  };

  return (
    <div className="flex flex-col gap-1.5 mb-2">
      {/* Abas Principais */}
      <div className="bg-[#222744] p-1.5 rounded-lg flex flex-wrap items-center gap-1.5 shadow-inner border border-[#2e3559]">
        <button
          onClick={handleClickEscalaGeral}
          className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs font-semibold transition-all cursor-pointer ${
            isEscalaGeralActive
              ? 'bg-[#ff7043] text-white shadow-sm'
              : 'text-[#b0b9db] hover:bg-[#2e3559] hover:text-white'
          }`}
        >
          <CalendarRange className="w-3.5 h-3.5" />
          Escala Geral (Diurno e Noturno)
        </button>

        <button
          onClick={() => onChangeTab('frequencia')}
          className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'frequencia'
              ? 'bg-[#ff7043] text-white shadow-sm'
              : 'text-[#b0b9db] hover:bg-[#2e3559] hover:text-white'
          }`}
        >
          <ClipboardCheck className="w-3.5 h-3.5" />
          Controle de Frequência (1/2 DA e AA)
        </button>
      </div>

      {/* Subabas de Escala Geral (Diurno e Noturno) */}
      {isEscalaGeralActive && (
        <div className="bg-[#181d34] px-2 py-1.5 rounded-lg flex flex-wrap items-center gap-1.5 border border-[#2a3154]">
          {subTabs.map((sub) => {
            const Icon = sub.icon;
            const isActive = activeTab === sub.id;
            return (
              <button
                key={sub.id}
                onClick={() => onChangeTab(sub.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-semibold transition-all cursor-pointer border ${
                  isActive
                    ? 'bg-[#2c345a] text-white border-[#ff7043]/70 shadow-sm'
                    : 'bg-transparent text-[#9aa5ce] border-transparent hover:bg-[#242a4a] hover:text-white'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#ff7043]' : ''}`} />
                {sub.label}
              </button>
            );
          })}

          <div className="ml-auto">
            <button
              onClick={onZerarGrade}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-semibold text-red-400 hover:text-white hover:bg-red-600/80 border border-red-500/40 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Zerar Grade da Escala
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

