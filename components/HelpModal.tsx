import React from 'react';
import { X, Bot, GitBranch, FileCode, Zap, MousePointerClick } from 'lucide-react';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const Feature: React.FC<{ icon: React.ReactNode; title: string; description: string; }> = ({ icon, title, description }) => (
    <div className="flex items-start gap-4">
        <div className="flex-shrink-0 w-8 h-8 bg-gray-700 rounded-lg flex items-center justify-center">{icon}</div>
        <div>
            <h4 className="font-semibold text-white">{title}</h4>
            <p className="text-sm text-gray-400">{description}</p>
        </div>
    </div>
);


const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div 
        className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50"
        onClick={onClose}
    >
      <div 
        className="bg-gray-800 border border-gray-700 rounded-lg shadow-2xl shadow-black/50 w-full max-w-2xl max-h-[90vh] flex flex-col"
        onClick={e => e.stopPropagation()}
    >
        <header className="flex items-center justify-between p-4 border-b border-gray-700">
          <h3 className="text-lg font-semibold text-white">Help Center</h3>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-700">
            <X size={20} />
          </button>
        </header>
        <main className="p-6 overflow-y-auto space-y-6">
            <p className="text-gray-300 mb-6">Welcome to DevAgent IDE! This is your AI-powered partner for building software. Here's a quick guide to the core features:</p>
            <Feature 
                icon={<Bot size={20} className="text-indigo-400" />}
                title="Agent Mode"
                description="Chat with the AI to generate code, explain concepts, or refactor your work. Code snippets can be added directly to the editor."
            />
            <Feature 
                icon={<GitBranch size={20} className="text-indigo-400" />}
                title="Plan Mode"
                description="Describe your project, and the AI will generate a mind map of the component structure. This creates a blueprint that the AI Agent will follow for more consistent code generation."
            />
             <Feature 
                icon={<MousePointerClick size={20} className="text-indigo-400" />}
                title="Interactive Mind Map"
                description="In Plan Mode, you can click on any component with children to expand or collapse its sub-tree, making it easy to navigate complex project plans."
            />
             <Feature 
                icon={<FileCode size={20} className="text-indigo-400" />}
                title="Code Mode"
                description="A fully-featured code editor with syntax highlighting for TSX/JavaScript."
            />
             <Feature 
                icon={<Zap size={20} className="text-indigo-400" />}
                title="AI Autocomplete"
                description="While typing in the Code Editor, the AI will provide suggestions. Press the Tab key to accept a suggestion."
            />

            <div className="pt-4 border-t border-gray-700">
                <h4 className="font-semibold text-white mb-2">Shortcuts</h4>
                <div className="text-sm text-gray-400 space-y-1">
                    <p><kbd className="px-2 py-1 font-mono text-xs font-semibold text-gray-300 bg-gray-700 rounded-md">Click Node</kbd> - Expand/Collapse a branch in Plan Mode.</p>
                    <p><kbd className="px-2 py-1 font-mono text-xs font-semibold text-gray-300 bg-gray-700 rounded-md">Tab</kbd> - Accept autocomplete suggestion.</p>
                    <p><kbd className="px-2 py-1 font-mono text-xs font-semibold text-gray-300 bg-gray-700 rounded-md">Enter</kbd> - Send message in Agent chat.</p>
                     <p><kbd className="px-2 py-1 font-mono text-xs font-semibold text-gray-300 bg-gray-700 rounded-md">Shift + Enter</kbd> - New line in Agent chat.</p>
                </div>
            </div>
        </main>
      </div>
    </div>
  );
};

export default HelpModal;