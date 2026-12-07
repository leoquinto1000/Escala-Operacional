import React, { useState, useEffect } from 'react';
import { X, AlertTriangle, HelpCircle, Check } from 'lucide-react';

export interface DialogConfig {
  mode: 'confirm' | 'prompt';
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  defaultValue?: string;
  placeholder?: string;
  onConfirm: (value?: string) => void;
}

interface ModalDialogoProps {
  config: DialogConfig | null;
  onClose: () => void;
}

export const ModalDialogo: React.FC<ModalDialogoProps> = ({ config, onClose }) => {
  const [inputValue, setInputValue] = useState('');

  useEffect(() => {
    if (config) {
      setInputValue(config.defaultValue || '');
    }
  }, [config]);

  if (!config) return null;

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (config.mode === 'prompt') {
      const trimmed = inputValue.trim();
      if (!trimmed) return;
      config.onConfirm(trimmed);
    } else {
      config.onConfirm();
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 no-print">
      <div className="bg-[#1b203a] border border-[#2e3559] text-slate-100 rounded-lg w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#2e3559] bg-[#15192d]">
          <h3 className="text-sm font-bold text-amber-400 flex items-center gap-2">
            {config.danger ? (
              <AlertTriangle className="w-4 h-4 text-red-400" />
            ) : (
              <HelpCircle className="w-4 h-4 text-amber-400" />
            )}
            {config.title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded hover:bg-slate-700/50 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="p-4 space-y-3">
          <p className="text-xs text-slate-200 whitespace-pre-line leading-relaxed">
            {config.message}
          </p>

          {config.mode === 'prompt' && (
            <input
              type="text"
              autoFocus
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={config.placeholder || ''}
              className="w-full bg-[#101426] border border-[#2e3559] text-white rounded px-3 py-2 text-xs focus:outline-hidden focus:border-amber-400"
              required
            />
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-[#2e3559]">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs text-slate-300 hover:text-white rounded hover:bg-slate-700/50 transition-colors cursor-pointer"
            >
              {config.cancelLabel || 'Cancelar'}
            </button>
            <button
              type="submit"
              className={`px-3.5 py-1.5 text-xs font-bold rounded flex items-center gap-1.5 transition-colors cursor-pointer ${
                config.danger
                  ? 'bg-red-600 hover:bg-red-500 text-white'
                  : 'bg-amber-500 hover:bg-amber-600 text-slate-950'
              }`}
            >
              <Check className="w-3.5 h-3.5" />
              {config.confirmLabel || 'Confirmar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
