
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { AppMode, MindMapNode, FileTreeNode, AutocompleteMode, ChatMessage, FilesystemOperation } from './types';
import Sidebar from './components/Sidebar';
import CodeEditorView from './components/CodeEditorView';
import AgentView from './components/AgentView';
import PlanView from './components/PlanView';
import HelpModal from './components/HelpModal';
import SettingsModal from './components/SettingsModal';
import RunModal from './components/RunModal';
import FileExplorer from './components/FileExplorer';
import PlanExplorer from './components/PlanExplorer';
import StatusBar from './components/StatusBar';
import { FileCode, BotMessageSquare, GitBranch, X, File as FileIcon, Play } from 'lucide-react';

const initialFileContents: Record<string, string> = {
  '/README.md': `# Welcome to DevAgent IDE!

This is your AI-powered development environment.

## How to Start

1.  **Chat with the Agent:** Open the "Agent Mode" (the robot icon on the left).
2.  **Describe your project:** Tell the agent what you want to build. For example:
    - "Create a basic React app with a simple counter."
    - "Set up a static HTML page with a CSS file."
    - "Build a to-do list application from scratch."

The agent will create the necessary files and code for you. Let's start building!
`
};

const initialFileTree: FileTreeNode[] = [
  { name: 'README.md', type: 'file', path: '/README.md' }
];


// --- File Tree Helper Functions ---

const addNodeToTree = (tree: FileTreeNode[], filePath: string): FileTreeNode[] => {
    const parts = filePath.split('/').filter(p => p);
    if (parts.length === 0) return tree;

    let currentLevel = tree;
    let currentPath = '';

    for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        currentPath += '/' + part;
        const isLastPart = i === parts.length - 1;
        
        let node = currentLevel.find(n => n.name === part);

        if (!node) {
            const newNode: FileTreeNode = {
                name: part,
                path: currentPath,
                type: isLastPart ? 'file' : 'folder',
                ...(isLastPart ? {} : { children: [] }),
            };
            currentLevel.push(newNode);
            currentLevel.sort((a, b) => a.name.localeCompare(b.name)).sort((a,b) => a.type === 'folder' ? -1 : 1);
            node = newNode;
        }

        if (!isLastPart && node.type === 'folder') {
            if (!node.children) node.children = [];
            currentLevel = node.children;
        }
    }
    return [...tree];
};


const removeNodeFromTree = (tree: FileTreeNode[], filePath: string): FileTreeNode[] => {
    const recursivelyRemove = (nodes: FileTreeNode[]): FileTreeNode[] => {
        return nodes
            .filter(node => node.path !== filePath)
            .map(node => {
                if (node.type === 'folder' && node.children) {
                    return { ...node, children: recursivelyRemove(node.children) };
                }
                return node;
            });
    };
    return recursivelyRemove(tree);
};


const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>(AppMode.Agent);
  const [mindMapData, setMindMapData] = useState<MindMapNode | null>(null);
  const [isHelpModalOpen, setHelpModalOpen] = useState(false);
  const [isSettingsModalOpen, setSettingsModalOpen] = useState(false);
  const [isRunModalOpen, setRunModalOpen] = useState(false);
  
  // VS Code UI State
  const [sidebarWidth, setSidebarWidth] = useState(250);
  const [isResizing, setIsResizing] = useState(false);
  const [fileContents, setFileContents] = useState(initialFileContents);
  const [fileTree, setFileTree] = useState(initialFileTree);
  const [openFiles, setOpenFiles] = useState<string[]>(['/README.md']);
  const [activeFile, setActiveFile] = useState<string>('/README.md');
  const [autocompleteMode, setAutocompleteMode] = useState<AutocompleteMode>('ai');

  // Agent State (lifted from AgentView)
  const [agentMessages, setAgentMessages] = useState<ChatMessage[]>([
    { sender: 'ai', text: "Hello! I'm your AI Dev Agent. Describe the project you want to build, and I'll create the files and write the code for you. For example, try asking me: 'Create a simple React to-do list app.'" }
  ]);
  
  const handleFileSelect = (path: string) => {
    if (!fileContents.hasOwnProperty(path)) return; // Don't open non-existent files
    if (!openFiles.includes(path)) {
      setOpenFiles([...openFiles, path]);
    }
    setActiveFile(path);
    setMode(AppMode.Code);
  };

  const handleTabSelect = (path: string) => {
    setActiveFile(path);
  };
  
  const handleTabClose = (path: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newOpenFiles = openFiles.filter(f => f !== path);
    setOpenFiles(newOpenFiles);
    if (activeFile === path) {
      setActiveFile(newOpenFiles[newOpenFiles.length - 1] || '');
    }
  };

  const handleCodeChange = (code: string) => {
    if (activeFile) {
      setFileContents(prev => ({ ...prev, [activeFile]: code }));
    }
  };
  
  const handleFileSystemChange = (operations: FilesystemOperation[]) => {
    let nextActiveFile = activeFile;
    let nextOpenFiles = [...openFiles];
    let nextFileContents = { ...fileContents };
    let nextFileTree = JSON.parse(JSON.stringify(fileTree)); // Deep copy

    operations.forEach(op => {
        switch (op.action) {
            case 'create':
                nextFileContents[op.filePath] = op.newContent || '';
                nextFileTree = addNodeToTree(nextFileTree, op.filePath);
                if (!nextOpenFiles.includes(op.filePath)) {
                    nextOpenFiles.push(op.filePath);
                }
                nextActiveFile = op.filePath;
                break;
            case 'edit':
                if (nextFileContents.hasOwnProperty(op.filePath)) {
                    nextFileContents[op.filePath] = op.newContent || '';
                    if (!nextOpenFiles.includes(op.filePath)) {
                        nextOpenFiles.push(op.filePath);
                    }
                    nextActiveFile = op.filePath;
                } else { // If editing a file that doesn't exist, treat it as create
                    nextFileContents[op.filePath] = op.newContent || '';
                    nextFileTree = addNodeToTree(nextFileTree, op.filePath);
                     if (!nextOpenFiles.includes(op.filePath)) {
                        nextOpenFiles.push(op.filePath);
                    }
                    nextActiveFile = op.filePath;
                }
                break;
            case 'delete':
                delete nextFileContents[op.filePath];
                nextFileTree = removeNodeFromTree(nextFileTree, op.filePath);
                nextOpenFiles = nextOpenFiles.filter(f => f !== op.filePath);
                if (nextActiveFile === op.filePath) {
                    nextActiveFile = nextOpenFiles[nextOpenFiles.length - 1] || '';
                }
                break;
        }
    });

    setFileContents(nextFileContents);
    setFileTree(nextFileTree);
    setOpenFiles(nextOpenFiles);
    setActiveFile(nextActiveFile);
    if (operations.length > 0) {
      setMode(AppMode.Code);
    }
  };
  
  const handleAgentPlanCreated = (plan: MindMapNode) => {
    setMindMapData(plan);
    setAgentMessages(prev => [...prev, { sender: 'ai', text: 'I have created a new plan for you. You can view it in the Plan Mode. I will now use this plan as the blueprint for my next steps.' }]);
    setMode(AppMode.Plan);
  };


  // Resizing logic
  const sidebarRef = useRef<HTMLDivElement>(null);

  const startResizing = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  }, []);

  const stopResizing = useCallback(() => {
    setIsResizing(false);
  }, []);

  const resize = useCallback((e: MouseEvent) => {
    if (isResizing && sidebarRef.current) {
      // Calculate new width based on mouse position
      const newWidth = e.clientX;
      if (newWidth > 150 && newWidth < 500) { // Set min/max width
        setSidebarWidth(newWidth);
      }
    }
  }, [isResizing]);

  useEffect(() => {
    window.addEventListener('mousemove', resize);
    window.addEventListener('mouseup', stopResizing);
    return () => {
      window.removeEventListener('mousemove', resize);
      window.removeEventListener('mouseup', stopResizing);
    };
  }, [resize, stopResizing]);
  

  const renderView = useCallback(() => {
    switch (mode) {
      case AppMode.Code:
        return <CodeEditorView 
          key={activeFile} // Add key to force re-mount and reset state on file change
          code={fileContents[activeFile] || ''} 
          setCode={handleCodeChange} 
          autocompleteMode={autocompleteMode}
        />;
      case AppMode.Agent:
        return <AgentView 
            mindMapData={mindMapData} 
            onFileSystemChange={handleFileSystemChange}
            onPlanCreated={handleAgentPlanCreated}
            activeFile={activeFile}
            fileTree={fileTree}
            fileContents={fileContents}
            messages={agentMessages}
            setMessages={setAgentMessages}
        />;
      case AppMode.Plan:
        return <PlanView mindMapData={mindMapData} setMindMapData={setMindMapData} />;
      default:
        return <AgentView 
            mindMapData={mindMapData} 
            onFileSystemChange={handleFileSystemChange}
            onPlanCreated={handleAgentPlanCreated}
            activeFile={activeFile}
            fileTree={fileTree}
            fileContents={fileContents}
            messages={agentMessages}
            setMessages={setAgentMessages}
        />;
    }
  }, [mode, activeFile, fileContents, mindMapData, autocompleteMode, agentMessages, fileTree]);
  
  const getFileName = (path: string) => path.split('/').pop() || '';

  return (
    <div className="flex h-screen w-full bg-gradient-to-br from-gray-900 via-gray-900 to-indigo-900/30 text-gray-200 font-sans text-sm">
      <Sidebar 
        currentMode={mode} 
        setMode={setMode} 
        onHelpClick={() => setHelpModalOpen(true)}
        onSettingsClick={() => setSettingsModalOpen(true)}
      />
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar Panel */}
        <div className="flex-shrink-0 flex" style={{ width: `${sidebarWidth}px` }}>
          <div ref={sidebarRef} className="flex-1 bg-gray-800/30 border-r border-gray-700/50 flex flex-col">
            <header className="p-3 border-b border-gray-700/50 text-xs uppercase font-bold text-gray-400 tracking-wider flex-shrink-0">
              {mode === AppMode.Plan ? 'PROJECT PLAN' : 'EXPLORER'}
            </header>
            <div className="flex-1 overflow-y-auto">
              {mode === AppMode.Plan 
                ? <PlanExplorer data={mindMapData} />
                : <FileExplorer tree={fileTree} onFileSelect={handleFileSelect} activeFile={activeFile} />
              }
            </div>
          </div>
        </div>


        {/* Resizer */}
        <div 
          className="w-1.5 cursor-col-resize bg-gray-700/50 hover:bg-indigo-500 transition-colors duration-200 flex-shrink-0"
          onMouseDown={startResizing}
        />

        {/* Main Content */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {(mode === AppMode.Code && openFiles.length > 0 && activeFile) && (
             <div className="flex-shrink-0 bg-gray-800/50 border-b border-gray-700/50 flex items-center justify-between">
                <div className="flex items-center flex-grow overflow-x-auto">
                  {openFiles.map(path => (
                    <button
                      key={path}
                      onClick={() => handleTabSelect(path)}
                      className={`flex-shrink-0 flex items-center gap-2 px-4 py-2 text-xs border-r border-gray-700/50 ${activeFile === path ? 'bg-gray-900/50 text-white' : 'text-gray-400 hover:bg-gray-700/50'}`}
                    >
                       <FileIcon className="w-3 h-3 text-indigo-400" />
                      <span>{getFileName(path)}</span>
                      <X size={12} className="ml-2 p-0.5 rounded-sm hover:bg-gray-600" onClick={(e) => handleTabClose(path, e)} />
                    </button>
                  ))}
                </div>
                <div className="px-2">
                    <button onClick={() => setRunModalOpen(true)} className="flex items-center gap-2 px-3 py-1 text-xs rounded-md bg-indigo-600 hover:bg-indigo-500 transition-colors">
                        <Play size={14} />
                        Run
                    </button>
                </div>
             </div>
          )}
          <div className="flex-1 overflow-y-auto relative bg-gray-900">
            {renderView()}
          </div>
          {mode === AppMode.Code && (
            <StatusBar 
              activeFile={activeFile} 
              autocompleteMode={autocompleteMode}
              setAutocompleteMode={setAutocompleteMode}
            />
          )}
        </main>
      </div>

      <HelpModal isOpen={isHelpModalOpen} onClose={() => setHelpModalOpen(false)} />
      <SettingsModal isOpen={isSettingsModalOpen} onClose={() => setSettingsModalOpen(false)} />
      <RunModal 
        isOpen={isRunModalOpen} 
        onClose={() => setRunModalOpen(false)} 
        fileContents={fileContents} 
      />
    </div>
  );
};

export default App;
