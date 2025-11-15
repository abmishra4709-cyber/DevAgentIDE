import React, { useState } from 'react';
import { MindMapNode } from '../types';
import MindMap from './MindMap';
import { getProjectPlan } from '../services/geminiService';
import { Sparkles, GitBranch } from 'lucide-react';

interface PlanViewProps {
  mindMapData: MindMapNode | null;
  setMindMapData: (data: MindMapNode | null) => void;
}

const PlanView: React.FC<PlanViewProps> = ({ mindMapData, setMindMapData }) => {
  const [idea, setIdea] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generatePlan = async () => {
    if (!idea.trim()) return;
    setIsLoading(true);
    setError(null);
    setMindMapData(null); // Clear previous plan
    try {
      const data = await getProjectPlan(idea);
      setMindMapData(data);
    } catch (err) {
      console.error("Error generating plan:", err);
      const errorMessage = err instanceof Error ? err.message : "An unknown error occurred.";
      setError(`Failed to generate project plan. ${errorMessage}. Please try again.`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-4 md:p-6 h-full flex flex-col">
      <div className="flex-shrink-0 mb-4">
        <h2 className="text-xl font-bold text-gray-200 mb-2 flex items-center gap-2"><GitBranch/> Plan Mode</h2>
        <p className="text-sm text-gray-400 mb-4">Describe your project idea, and the AI will generate a mind map to visualize the architecture and components.</p>
        <div className="flex gap-2">
          <input
            type="text"
            value={idea}
            onChange={e => setIdea(e.target.value)}
            onKeyPress={e => e.key === 'Enter' && generatePlan()}
            placeholder="e.g., A to-do list app with user authentication"
            className="flex-grow bg-gray-800 border border-gray-700 rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            onClick={generatePlan}
            disabled={isLoading}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 disabled:bg-gray-600 flex items-center gap-2 transition-colors"
          >
            {isLoading ? (
                <>
                    <div className="w-5 h-5 border-2 border-t-transparent border-white rounded-full animate-spin"></div>
                    <span>Generating...</span>
                </>
            ) : (
                <>
                    <Sparkles size={16} />
                    <span>Generate Plan</span>
                </>
            )}
          </button>
        </div>
      </div>
      <div 
        className="flex-1 rounded-lg shadow-inner shadow-black/30 overflow-hidden flex items-center justify-center relative bg-gray-900"
      >
        {isLoading && (
            <div className="text-center text-gray-400 z-10">
                <div className="w-8 h-8 border-4 border-t-transparent border-indigo-400 rounded-full animate-spin mx-auto mb-4"></div>
                <p>Building mind map... this can take a moment.</p>
            </div>
        )}
        {error && <p className="text-red-400 px-4 text-center z-10">{error}</p>}
        {!isLoading && !error && !mindMapData && (
          <div className="text-center text-gray-500 z-10">
            <GitBranch size={48} className="mx-auto mb-4 opacity-30"/>
            <p>Your project plan will appear here.</p>
            <p className="text-xs mt-2">Enter an idea above to generate a plan.</p>
          </div>
        )}
        {mindMapData && <MindMap data={mindMapData} />}
      </div>
    </div>
  );
};

export default PlanView;