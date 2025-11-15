import React from 'react';
import { X, Palette, Code2, Type, ChevronsRightLeft } from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SettingRow: React.FC<{icon: React.ReactNode, label: string, control: React.ReactNode}> = ({icon, label, control}) => (
    <div className="flex items-center justify-between p-3 bg-gray-900/50 rounded-lg opacity-60 cursor-not-allowed">
        <div className='flex items-center gap-3'>
            {icon}
            <span className="text-white">{label}</span>
        </div>
        {control}
    </div>
);

const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div 
        className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50"
        onClick={onClose}
    >
      <div 
        className="bg-gray-800 border border-gray-700 rounded-lg shadow-2xl shadow-black/50 w-full max-w-lg"
        onClick={e => e.stopPropagation()}
    >
        <header className="flex items-center justify-between p-4 border-b border-gray-700">
          <h3 className="text-lg font-semibold text-white">Settings</h3>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-700">
            <X size={20} />
          </button>
        </header>
        <main className="p-6 space-y-6">
            <div>
              <h4 className="text-sm font-semibold text-gray-400 mb-3">Appearance</h4>
              <div className="space-y-3">
                <SettingRow 
                  icon={<Palette size={20} className="text-indigo-400"/>}
                  label="Theme"
                  control={<div className="px-3 py-1 bg-gray-700 rounded text-sm text-gray-300">Okaidia</div>}
                />
                <SettingRow 
                  icon={<Type size={20} className="text-indigo-400"/>}
                  label="Font Size"
                  control={<div className="px-3 py-1 bg-gray-700 rounded text-sm text-gray-300">14px</div>}
                />
              </div>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-gray-400 mb-3">AI Engine</h4>
              <div className="space-y-3">
                 <SettingRow 
                  icon={<Code2 size={20} className="text-indigo-400"/>}
                  label="AI Model"
                  control={<div className="px-3 py-1 bg-gray-700 rounded text-sm text-gray-300">Gemini 2.5 Series</div>}
                />
                 <SettingRow 
                  icon={<ChevronsRightLeft size={20} className="text-indigo-400"/>}
                  label="Autocomplete Delay"
                  control={<div className="px-3 py-1 bg-gray-700 rounded text-sm text-gray-300">1000ms</div>}
                />
              </div>
            </div>
             <p className="text-xs text-gray-500 text-center pt-4">More settings coming soon!</p>
        </main>
      </div>
    </div>
  );
};

export default SettingsModal;