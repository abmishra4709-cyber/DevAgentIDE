import React from 'react';
import { AppMode } from '../types';
import { FileCode, BotMessageSquare, GitBranch, Settings, LifeBuoy } from 'lucide-react';

interface SidebarProps {
  currentMode: AppMode;
  setMode: (mode: AppMode) => void;
  onHelpClick: () => void;
  onSettingsClick: () => void;
}

const SidebarIcon: React.FC<{
  icon: React.ReactNode;
  label: string;
  isActive: boolean;
  onClick: () => void;
}> = ({ icon, label, isActive, onClick }) => (
  <button
    onClick={onClick}
    aria-label={label}
    className={`
      group relative flex justify-center items-center w-12 h-12 rounded-lg 
      transition-all duration-300 ease-in-out
      ${isActive 
        ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/50' 
        : 'text-gray-400 hover:bg-gray-700/50 hover:text-indigo-400'
      }
    `}
  >
    {icon}
    <span 
      className="absolute left-full ml-4 px-2 py-1 bg-gray-800 text-xs rounded-md 
                 opacity-0 group-hover:opacity-100 transition-opacity duration-300
                 whitespace-nowrap pointer-events-none z-10"
    >
      {label}
    </span>
    {isActive && <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-indigo-400 rounded-r-full"></div>}
  </button>
);

const Sidebar: React.FC<SidebarProps> = ({ currentMode, setMode, onHelpClick, onSettingsClick }) => {
  return (
    <nav className="flex flex-col items-center justify-between w-16 py-4 bg-gray-900/30 border-r border-gray-700/50 z-20">
      <div className="flex flex-col items-center gap-4">
        <SidebarIcon
          icon={<BotMessageSquare size={24} />}
          label="Agent Mode"
          isActive={currentMode === AppMode.Agent}
          onClick={() => setMode(AppMode.Agent)}
        />
        <SidebarIcon
          icon={<GitBranch size={24} />}
          label="Plan Mode"
          isActive={currentMode === AppMode.Plan}
          onClick={() => setMode(AppMode.Plan)}
        />
        <SidebarIcon
          icon={<FileCode size={24} />}
          label="Code Mode"
          isActive={currentMode === AppMode.Code}
          onClick={() => setMode(AppMode.Code)}
        />
      </div>
      <div className="flex flex-col items-center gap-4">
        <SidebarIcon
            icon={<LifeBuoy size={24} />}
            label="Help"
            isActive={false}
            onClick={onHelpClick}
        />
        <SidebarIcon
            icon={<Settings size={24} />}
            label="Settings"
            isActive={false}
            onClick={onSettingsClick}
        />
      </div>
    </nav>
  );
};

export default Sidebar;
