import React from 'react';
import { GitBranch, CheckCircle, Bell, Sparkles, Keyboard } from 'lucide-react';
import { AutocompleteMode } from '../types';

interface StatusBarProps {
  activeFile?: string;
  autocompleteMode: AutocompleteMode;
  setAutocompleteMode: (mode: AutocompleteMode) => void;
}

const StatusBar: React.FC<StatusBarProps> = ({ activeFile, autocompleteMode, setAutocompleteMode }) => {
  const getLanguage = (filename?: string) => {
    if (!filename) return 'plaintext';
    const ext = filename.split('.').pop();
    switch (ext) {
      case 'ts':
      case 'tsx':
        return 'TypeScript React';
      case 'js':
      case 'jsx':
        return 'JavaScript';
      case 'json':
        return 'JSON';
      case 'md':
        return 'Markdown';
      default:
        return 'plaintext';
    }
  };

  const toggleAutocomplete = () => {
    setAutocompleteMode(autocompleteMode === 'ai' ? 'basic' : 'ai');
  };

  return (
    <footer className="flex-shrink-0 h-6 bg-gray-900 border-t border-gray-700/50 flex items-center justify-between px-4 text-xs text-gray-400">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-1 hover:bg-gray-700/50 px-2 rounded-sm cursor-pointer">
          <GitBranch size={12} />
          <span>main</span>
        </div>
        <div className="flex items-center gap-1">
          {activeFile && (
            <span className="hover:bg-gray-700/50 px-2 rounded-sm cursor-pointer">
              {getLanguage(activeFile)}
            </span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-4">
        <button onClick={toggleAutocomplete} className="flex items-center gap-1 hover:bg-gray-700/50 px-2 rounded-sm cursor-pointer" title="Toggle Autocomplete Mode">
            {autocompleteMode === 'ai' ? 
              <><Sparkles size={14} className="text-indigo-400" /> AI</> : 
              <><Keyboard size={14} /> Basic</>
            }
        </button>
        <div className="flex items-center gap-1 hover:bg-gray-700/50 px-2 rounded-sm cursor-pointer">
          <CheckCircle size={12} />
          <span>Ready</span>
        </div>
        <div className="flex items-center gap-1 hover:bg-gray-700/50 px-2 rounded-sm cursor-pointer">
          <Bell size={12} />
        </div>
      </div>
    </footer>
  );
};

export default StatusBar;
