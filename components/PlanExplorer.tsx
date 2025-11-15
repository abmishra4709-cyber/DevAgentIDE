import React, { useState } from 'react';
import { MindMapNode } from '../types';
import { ChevronRight, ChevronDown, GitCommit, GitBranch, GitPullRequest } from 'lucide-react';

interface PlanExplorerProps {
  data: MindMapNode | null;
}

const PlanNode: React.FC<{ node: MindMapNode; depth: number; }> = ({ node, depth }) => {
  const [isOpen, setIsOpen] = useState(depth < 2); // Auto-expand first two levels
  const hasChildren = node.children && node.children.length > 0;

  const Icon = depth === 0 ? GitCommit : (hasChildren ? GitBranch : GitPullRequest);
  const iconColor = depth === 0 ? 'text-indigo-400' : (hasChildren ? 'text-teal-400' : 'text-amber-400');

  return (
    <div>
      <div 
        onClick={() => hasChildren && setIsOpen(!isOpen)}
        className="flex items-center p-1.5 rounded-md cursor-pointer hover:bg-gray-700/50 overflow-hidden"
        style={{ paddingLeft: `${depth * 12 + 8}px` }}
      >
        {hasChildren ? (
            isOpen ? <ChevronDown size={14} className="mr-1 flex-shrink-0" /> : <ChevronRight size={14} className="mr-1 flex-shrink-0" />
        ) : (
            <div className="w-4 mr-1 flex-shrink-0"></div> /* Spacer for alignment */
        )}
        <Icon size={16} className={`mr-2 flex-shrink-0 ${iconColor}`} />
        <span className="text-sm truncate min-w-0" title={node.name}>{node.name}</span>
      </div>
      {isOpen && hasChildren && (
        <div>
          {node.children.map((child, index) => <PlanNode key={`${child.name}-${index}`} node={child} depth={depth + 1} />)}
        </div>
      )}
    </div>
  );
};


const PlanExplorer: React.FC<PlanExplorerProps> = ({ data }) => {
  if (!data) {
    return (
        <div className="p-4 text-sm text-gray-500">
            No project plan has been generated yet.
        </div>
    )
  }
  return (
    <div className="p-2 space-y-1">
      <PlanNode node={data} depth={0} />
    </div>
  );
};

export default PlanExplorer;