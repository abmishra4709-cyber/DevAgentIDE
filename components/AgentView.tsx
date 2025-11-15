
import React, { useState, useRef, useEffect } from 'react';
import { ChatMessage, MindMapNode, AgentResponse, FilesystemOperation, FileTreeNode } from '../types';
import { chatWithAgent } from '../services/geminiService';
import { Send, Bot, User, GitBranch, Sparkles, FilePlus2, Trash2, FileCode2, Terminal, Hammer } from 'lucide-react';

interface AgentViewProps {
  mindMapData: MindMapNode | null;
  onFileSystemChange: (operations: FilesystemOperation[]) => void;
  onPlanCreated: (plan: MindMapNode) => void;
  activeFile: string;
  fileTree: FileTreeNode[];
  fileContents: Record<string, string>;
  messages: ChatMessage[];
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
}

const AgentView: React.FC<AgentViewProps> = ({ mindMapData, onFileSystemChange, onPlanCreated, activeFile, fileTree, fileContents, messages, setMessages }) => {
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(scrollToBottom, [messages]);
  
  const processAgentResponse = (aiResponse: AgentResponse) => {
    switch (aiResponse.type) {
      case 'plan': {
        if (aiResponse.plan) {
          const planMessage: ChatMessage = {
            sender: 'ai',
            text: aiResponse.content || 'I have created a project plan. Would you like to view it?',
            isPlanConfirmation: true,
            proposedPlan: aiResponse.plan,
          };
          setMessages(prev => [...prev, planMessage]);
        } else {
           const aiMessage: ChatMessage = { sender: 'ai', text: aiResponse.content || "I have a plan, but it's empty." };
           setMessages(prev => [...prev, aiMessage]);
        }
        break;
      }
      case 'filesystem': {
        if (aiResponse.operations && aiResponse.operations.length > 0) {
          const confirmationMessage: ChatMessage = {
            sender: 'ai',
            text: aiResponse.summary || 'I have some changes to apply to the filesystem.',
            isEditConfirmation: true,
            proposedOperations: aiResponse.operations,
          };
          setMessages(prev => [...prev, confirmationMessage]);
        } else {
          // No operations, treat as a chat message with the summary if available.
          const aiMessage: ChatMessage = { sender: 'ai', text: aiResponse.summary || "I analyzed the files but found no changes to make." };
          setMessages(prev => [...prev, aiMessage]);
        }
        break;
      }
      case 'choice': {
        const choiceMessage: ChatMessage = {
          sender: 'ai',
          text: aiResponse.content,
          isChoiceConfirmation: true,
          originalPrompt: aiResponse.originalPrompt,
        };
        setMessages(prev => [...prev, choiceMessage]);
        break;
      }
      case 'chat': {
        const aiMessage: ChatMessage = { sender: 'ai', text: aiResponse.content || "I don't have anything more to say." };
        setMessages(prev => [...prev, aiMessage]);
        break;
      }
      default: {
        const aiMessage: ChatMessage = { sender: 'ai', text: "Sorry, I received a response I don't understand." };
        setMessages(prev => [...prev, aiMessage]);
        break;
      }
    }
  };

  const sendProgrammaticMessage = async (prompt: string) => {
    setIsLoading(true);
    try {
      const aiResponse: AgentResponse = await chatWithAgent(prompt, messages, mindMapData, fileTree, fileContents);
      processAgentResponse(aiResponse);
    } catch (error) {
       console.error("Error chatting with agent:", error);
       const errorMessage: ChatMessage = { sender: 'ai', text: `Sorry, I encountered an error. Please check the console for details. \n\n${error instanceof Error ? error.message : String(error)}` };
       setMessages(prev => [...prev, errorMessage]);
    } finally {
        setIsLoading(false);
    }
  };

  const handleSend = async () => {
    if (input.trim() === '' || isLoading) return;

    const userMessage: ChatMessage = { sender: 'user', text: input };
    setMessages(prev => [...prev, userMessage]);
    const currentInput = input;
    setInput('');
    await sendProgrammaticMessage(currentInput);
  };

  const handleChoiceSelection = (choice: 'plan' | 'build', originalPrompt: string, originalMessage: ChatMessage) => {
    setMessages(prev => prev.map(m => 
        m === originalMessage 
        ? { ...m, isChoiceConfirmation: false, text: `${m.text}\n\n*You chose to ${choice === 'plan' ? 'create a plan' : 'build the project'}.*` }
        : m
    ));

    const newPrompt = choice === 'plan' 
        ? `The user wants a project plan. The original request was: "${originalPrompt}"`
        : `The user wants to build the project directly without a plan. The original request was: "${originalPrompt}"`;

    sendProgrammaticMessage(newPrompt);
  };
  
  const handleKeyPress = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const renderMessageContent = (msg: ChatMessage, index: number) => {
    const marked = (window as any).marked;
    
    const handleApplyAll = () => {
      if (msg.proposedOperations) {
        onFileSystemChange(msg.proposedOperations);
        setMessages(prevMessages => prevMessages.map(m => 
          m === msg ? { ...m, proposedOperations: [], text: `${m.text}\n\n*All changes applied.*` } : m
        ));
      }
    };
    
    const handleViewPlan = (plan: MindMapNode) => {
        onPlanCreated(plan);
        setMessages(prevMessages => prevMessages.map(m => 
            m === msg ? { ...m, isPlanConfirmation: false, text: `${m.text}\n\n*Switched to Plan View.*` } : m
        ));
    };

    const htmlContent = marked ? marked.parse(msg.text) : `<p class="whitespace-pre-wrap">${msg.text}</p>`;

    return (
      <>
        <div className="prose prose-sm prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: htmlContent }} />
        
        {msg.isChoiceConfirmation && msg.originalPrompt && (
           <div className="mt-4 border-t border-gray-700/50 pt-3 flex flex-col sm:flex-row gap-2">
             <button 
                onClick={() => handleChoiceSelection('plan', msg.originalPrompt!, msg)}
                className="w-full px-3 py-2 text-sm bg-gray-700 hover:bg-gray-600 rounded-md transition-colors flex items-center justify-center gap-2"
              >
                <GitBranch size={16} />
                Create a Plan
              </button>
              <button 
                onClick={() => handleChoiceSelection('build', msg.originalPrompt!, msg)}
                className="w-full px-3 py-2 text-sm bg-indigo-600 hover:bg-indigo-500 rounded-md transition-colors flex items-center justify-center gap-2"
              >
                <Hammer size={16} />
                Build Project
              </button>
           </div>
        )}

        {msg.isPlanConfirmation && msg.proposedPlan && (
           <div className="mt-4 border-t border-gray-700/50 pt-3">
             <button 
                onClick={() => handleViewPlan(msg.proposedPlan!)}
                className="w-full px-3 py-2 text-sm bg-indigo-600 hover:bg-indigo-500 rounded-md transition-colors flex items-center justify-center gap-2"
              >
                <GitBranch size={16} />
                View Plan
              </button>
           </div>
        )}

        {msg.proposedOperations && msg.proposedOperations.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-gray-700/50 pt-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">Proposed Changes:</h4>
            {msg.proposedOperations.map((op, opIndex) => {
                let icon;
                let actionText;

                switch (op.action) {
                    case 'create':
                        icon = <FilePlus2 size={16} className="text-green-400 flex-shrink-0" />;
                        actionText = 'Create';
                        break;
                    case 'delete':
                        icon = <Trash2 size={16} className="text-red-400 flex-shrink-0" />;
                        actionText = 'Delete';
                        break;
                    default: // 'edit'
                        icon = <FileCode2 size={16} className="text-indigo-400 flex-shrink-0" />;
                        actionText = 'Edit';
                        break;
                }

                return (
                  <div key={`${index}-${opIndex}`} className="bg-gray-900/50 p-2 rounded-md flex items-center justify-between text-xs transition-all hover:bg-gray-900">
                    <div className="flex items-center gap-2 overflow-hidden">
                       {icon}
                       <span className="font-mono truncate" title={op.filePath}>{op.filePath}</span>
                    </div>
                    {/* Individual apply button removed for simplicity, use Apply All */}
                  </div>
                );
            })}
             <button 
                onClick={handleApplyAll}
                className="w-full mt-3 px-3 py-2 text-sm bg-indigo-600 hover:bg-indigo-500 rounded-md transition-colors flex items-center justify-center gap-2"
              >
                <Terminal size={16} />
                Apply All Changes
              </button>
          </div>
        )}
      </>
    );
  };

  return (
    <div className="h-full flex flex-col p-4 md:p-6">
      <div className="flex-1 overflow-y-auto mb-4 pr-2 space-y-6">
        {messages.map((msg, index) => (
          <div key={index} className={`flex items-start gap-4 ${msg.sender === 'user' ? 'justify-end' : ''}`}>
            {msg.sender === 'ai' && (
              <div className="w-8 h-8 flex-shrink-0 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center">
                <Bot size={20} className="text-white" />
              </div>
            )}
            <div className={`w-full max-w-2xl p-4 rounded-2xl shadow-md ${msg.sender === 'ai' ? 'bg-gray-800 text-gray-300 rounded-tl-none' : 'bg-indigo-600 text-white rounded-br-none'}`}>
              {renderMessageContent(msg, index)}
            </div>
             {msg.sender === 'user' && (
              <div className="w-8 h-8 flex-shrink-0 bg-gray-700 rounded-full flex items-center justify-center">
                <User size={20} className="text-gray-300" />
              </div>
            )}
          </div>
        ))}
        {isLoading && (
          <div className="flex items-start gap-4">
             <div className="w-8 h-8 flex-shrink-0 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center">
                <Bot size={20} className="text-white" />
              </div>
            <div className="max-w-xl p-4 rounded-2xl bg-gray-800 rounded-tl-none">
                <div className="flex items-center gap-2 text-gray-400">
                    <Sparkles className="w-4 h-4 animate-pulse" />
                    <span>Thinking...</span>
                </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>
      <div className="relative">
        <textarea
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder={`Ask me to build your project...`}
          rows={1}
          className="w-full bg-gray-800 border border-gray-700 rounded-lg py-3 pl-4 pr-20 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
        />
        <button
          onClick={handleSend}
          disabled={isLoading}
          className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-md bg-indigo-600 text-white hover:bg-indigo-500 disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors"
        >
          {isLoading ? 
            <div className="w-5 h-5 border-2 border-t-transparent border-white rounded-full animate-spin"></div> :
            <Send size={20} />
          }
        </button>
      </div>
      <div className="mt-2 text-center text-xs text-gray-500">
        Press <kbd className="px-2 py-1 text-xs font-semibold text-gray-300 bg-gray-700 border border-gray-600 rounded-md">Enter</kbd> to send, <kbd className="px-2 py-1 text-xs font-semibold text-gray-300 bg-gray-700 border border-gray-600 rounded-md">Shift + Enter</kbd> for a new line.
      </div>
    </div>
  );
};

export default AgentView;