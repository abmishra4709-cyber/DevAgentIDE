import React, { useState } from 'react';
import { FileTreeNode } from '../types';
import { ChevronRight, ChevronDown, Folder, File as FileIcon, FileJson, FileCode2 } from 'lucide-react';

interface FileExplorerProps {
  tree: FileTreeNode[];
  onFileSelect: (path: string) => void;
  activeFile: string;
}

const FileTypeIcon: React.FC<{ name: string }> = ({ name }) => {
  const extension = name.split('.').pop();
  switch (extension) {
    case 'json':
      return <FileJson className="w-4 h-4 text-amber-400" />;
    case 'tsx':
    case 'jsx':
       return <FileCode2 className="w-4 h-4 text-cyan-400" />;
    default:
      return <FileIcon className="w-4 h-4 text-gray-400" />;
  }
};

const ExplorerNode: React.FC<{ node: FileTreeNode; onFileSelect: (path: string) => void; depth: number; activeFile: string; }> = ({ node, onFileSelect, depth, activeFile }) => {
  const [isOpen, setIsOpen] = useState(true);

  if (node.type === 'folder') {
    return (
      <div>
        <div 
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center p-1.5 rounded-md cursor-pointer hover:bg-gray-700/50 overflow-hidden"
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
        >
          {isOpen ? <ChevronDown size={14} className="mr-1 flex-shrink-0" /> : <ChevronRight size={14} className="mr-1 flex-shrink-0" />}
          <Folder size={16} className="mr-2 text-indigo-400 flex-shrink-0" />
          <span className="text-sm truncate min-w-0" title={node.name}>{node.name}</span>
        </div>
        {isOpen && node.children && (
          <div>
            {node.children.map(child => <ExplorerNode key={child.path} node={child} onFileSelect={onFileSelect} depth={depth + 1} activeFile={activeFile} />)}
          </div>
        )}
      </div>
    );
  }

  const isActive = activeFile === node.path;
  return (
    <div
      onClick={() => onFileSelect(node.path)}
      className={`flex items-center p-1.5 rounded-md cursor-pointer overflow-hidden ${isActive ? 'bg-indigo-500/20' : 'hover:bg-gray-700/50'}`}
      style={{ paddingLeft: `${depth * 12 + 8}px` }}
    >
      <div className="w-4 mr-1 flex-shrink-0"></div> {/* Spacer for alignment */}
      <div className="mr-2 flex-shrink-0"><FileTypeIcon name={node.name} /></div>
      <span className={`text-sm truncate min-w-0 ${isActive ? 'text-indigo-300' : ''}`} title={node.name}>{node.name}</span>
    </div>
  );
};


const FileExplorer: React.FC<FileExplorerProps> = ({ tree, onFileSelect, activeFile }) => {
  return (
    <div className="p-2 space-y-1">
      {tree.map(node => (
        <ExplorerNode key={node.path} node={node} onFileSelect={onFileSelect} depth={0} activeFile={activeFile} />
      ))}
    </div>
  );
};

export default FileExplorer;