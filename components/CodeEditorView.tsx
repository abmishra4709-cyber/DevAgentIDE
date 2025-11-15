import React, { useState, useCallback, useEffect, useReducer, useRef, useMemo } from 'react';
import Editor from 'react-simple-code-editor';
import { getAutocompleteSuggestion, refactorCode, explainCode, addCodeComments } from '../services/geminiService';
import { Zap, Wand2, BookOpen, MessageSquarePlus, LoaderCircle, X, Keyboard, Sparkles } from 'lucide-react';
import { AutocompleteMode } from '../types';

// Debounce function
const debounce = <F extends (...args: any[]) => any>(func: F, waitFor: number) => {
  let timeout: ReturnType<typeof setTimeout> | null = null;
  return (...args: Parameters<F>): Promise<ReturnType<F>> =>
    new Promise(resolve => {
      if (timeout) {
        clearTimeout(timeout);
      }
      timeout = setTimeout(() => resolve(func(...args)), waitFor);
    });
};

// FIX: Define CodeEditorViewProps interface
interface CodeEditorViewProps {
  code: string;
  setCode: (code: string) => void;
  autocompleteMode: AutocompleteMode;
}

const ExplanationModal: React.FC<{ content: string; onClose: () => void }> = ({ content, onClose }) => {
    const marked = (window as any).marked;
    const htmlContent = marked ? marked.parse(content) : `<pre class="text-gray-300 whitespace-pre-wrap font-sans text-sm">${content}</pre>`;

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
            <div className="bg-gray-800 border border-gray-700 rounded-lg shadow-2xl w-full max-w-3xl max-h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
                <header className="flex items-center justify-between p-4 border-b border-gray-700">
                    <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                        <BookOpen size={20} className="text-indigo-400" />
                        AI Code Explanation
                    </h3>
                    <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-700">
                        <X size={20} />
                    </button>
                </header>
                <main className="p-6 overflow-y-auto prose prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: htmlContent }} />
            </div>
        </div>
    );
};

const CodeEditorView: React.FC<CodeEditorViewProps> = ({ code, setCode, autocompleteMode }) => {
  const [suggestion, setSuggestion] = useState('');
  const [isAutocompleteLoading, setAutocompleteLoading] = useState(false);
  const [aiActionLoading, setAiActionLoading] = useState<'refactor' | 'explain' | 'comments' | null>(null);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [_, forceUpdate] = useReducer(x => x + 1, 0);
  // FIX: Use InstanceType<typeof Editor> to correctly get the type of the Editor component instance.
  // This resolves the error "'Editor' refers to a value, but is being used as a type here."
  const editorRef = useRef<InstanceType<typeof Editor> & { _input: HTMLTextAreaElement }>(null);
  const lineNumbersRef = useRef<HTMLDivElement>(null);
  const suggestionRequestRef = useRef(0); // Used to prevent race conditions

  const codeTokens = useMemo(() => {
    const commonKeywords = ['import', 'from', 'export', 'default', 'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'switch', 'case', 'break', 'continue', 'new', 'this', 'true', 'false', 'null', 'undefined'];
    const words = code.match(/\b\w+\b/g) || [];
    return [...new Set([...commonKeywords, ...words])];
  }, [code]);

  useEffect(() => {
    // Invalidate any ongoing suggestion requests when the code changes externally (e.g., switching files)
    suggestionRequestRef.current += 1;
    setSuggestion('');
    setAutocompleteLoading(false);
  }, [code]);

  useEffect(() => {
    const Prism = (window as any).Prism;
    if (Prism?.languages?.tsx) return;
    const autoloader = Prism?.plugins?.autoloader;
    if (autoloader?.loadLanguages) {
        autoloader.loadLanguages('tsx', forceUpdate, () => console.error("Failed to load tsx language for Prism."));
    }
  }, []);

  const syncScroll = () => {
    if (editorRef.current?._input && lineNumbersRef.current) {
      lineNumbersRef.current.scrollTop = editorRef.current._input.scrollTop;
    }
  };

  const fetchAISuggestion = async (currentCode: string) => {
    if (currentCode.trim().length < 10 || aiActionLoading) {
      setSuggestion('');
      return;
    }

    suggestionRequestRef.current += 1;
    const thisRequestId = suggestionRequestRef.current;

    setAutocompleteLoading(true);
    try {
      const result = await getAutocompleteSuggestion(currentCode);
      if (thisRequestId === suggestionRequestRef.current) {
        setSuggestion(result || '');
      }
    } catch (error) {
      console.error("Error fetching AI suggestion:", error);
      if (thisRequestId === suggestionRequestRef.current) {
        setSuggestion('');
      }
    } finally {
      if (thisRequestId === suggestionRequestRef.current) {
        setAutocompleteLoading(false);
      }
    }
  };
  
  const getBasicSuggestion = (currentCode: string) => {
    const lines = currentCode.split('\n');
    const lastLine = lines[lines.length - 1];
    const currentWordMatch = lastLine.match(/(\w+)$/);
    if (!currentWordMatch) {
      setSuggestion('');
      return;
    }
    const currentWord = currentWordMatch[1];
    const foundSuggestion = codeTokens.find(token => token.startsWith(currentWord) && token !== currentWord);
    setSuggestion(foundSuggestion ? foundSuggestion.slice(currentWord.length) : '');
  };

  const debouncedFetchAISuggestion = useCallback(debounce(fetchAISuggestion, 1000), [aiActionLoading]);

  const handleCodeChange = (newCode: string) => {
    setCode(newCode);
    setSuggestion('');
    if (autocompleteMode === 'ai') {
      debouncedFetchAISuggestion(newCode);
    } else {
      getBasicSuggestion(newCode);
    }
  };

  // FIX: Broaden the event type to HTMLElement to satisfy the onKeyDown prop which is applied to both a div and a textarea.
  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Tab' && suggestion && !isAutocompleteLoading) {
      e.preventDefault();
      const currentCode = code;
      const leadingWhitespace = currentCode.match(/\s*$/)?.[0] || '';
      
      const lines = suggestion.split('\n');
      const currentIndentation = currentCode.split('\n').pop()?.match(/^\s*/)?.[0] || '';
      const suggestionWithIndentation = lines.map((line, index) => {
          if(index === 0) return line;
          return currentIndentation + line;
      }).join('\n');


      setCode(currentCode.slice(0, currentCode.length - leadingWhitespace.length) + suggestionWithIndentation);
      setSuggestion('');
    }
  };

  const highligherWithSuggestion = (codeText: string) => {
    const Prism = (window as any).Prism;
    const grammar = Prism?.languages?.tsx || Prism?.languages?.clike;

    const suggestionHTML = isAutocompleteLoading 
        ? `<span class="suggestion-text animate-pulse">...</span>`
        : `<span class="suggestion-text">${suggestion.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</span>`;
    
    if (!Prism || !grammar) {
      const escapedCode = codeText.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      return `${escapedCode}${suggestionHTML}`;
    }

    const highlightedCode = Prism.highlight(codeText, grammar, 'tsx');
    return `${highlightedCode}${suggestionHTML}`;
  };

  const handleAction = async (action: 'refactor' | 'explain' | 'comments') => {
    if (aiActionLoading || !code.trim()) return;
    setAiActionLoading(action);
    try {
      switch (action) {
        case 'refactor': setCode(await refactorCode(code)); break;
        case 'explain': setExplanation(await explainCode(code)); break;
        case 'comments': setCode(await addCodeComments(code)); break;
      }
    } catch (error) {
      console.error(`Error during AI action: ${action}`, error);
    } finally {
      setAiActionLoading(null);
    }
  };

  const lineCount = code.split('\n').length;
  const isLoading = !!aiActionLoading;

  return (
    <div className="p-4 md:p-6 h-full flex flex-col">
      {explanation && <ExplanationModal content={explanation} onClose={() => setExplanation(null)} />}
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-xl font-bold text-gray-200">Code Editor</h2>
        <div className="flex items-center gap-2 text-sm text-indigo-400">
            {autocompleteMode === 'ai' ? 
            <><Sparkles size={16} /><span>AI Autocomplete</span></> : 
            <><Keyboard size={16} /><span>Basic Autocomplete</span></>
          }
        </div>
      </div>
      
      <div className="flex items-center gap-2 mb-4 p-2 bg-gray-800/50 border border-gray-700/50 rounded-lg">
        <button onClick={() => handleAction('refactor')} disabled={isLoading} className="flex items-center gap-2 px-3 py-1.5 text-sm rounded-md bg-gray-700 hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
          {aiActionLoading === 'refactor' ? <LoaderCircle size={16} className="animate-spin" /> : <Wand2 size={16} />}
          Refactor
        </button>
        <button onClick={() => handleAction('explain')} disabled={isLoading} className="flex items-center gap-2 px-3 py-1.5 text-sm rounded-md bg-gray-700 hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
          {aiActionLoading === 'explain' ? <LoaderCircle size={16} className="animate-spin" /> : <BookOpen size={16} />}
          Explain
        </button>
        <button onClick={() => handleAction('comments')} disabled={isLoading} className="flex items-center gap-2 px-3 py-1.5 text-sm rounded-md bg-gray-700 hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
          {aiActionLoading === 'comments' ? <LoaderCircle size={16} className="animate-spin" /> : <MessageSquarePlus size={16} />}
          Add Comments
        </button>
      </div>

      <div className="flex-1 bg-gray-800 rounded-lg shadow-inner shadow-black/30 relative flex">
        <div ref={lineNumbersRef} className="text-right pr-2 py-4 text-gray-500 font-mono text-sm select-none overflow-y-hidden" style={{ lineHeight: '1.5', minWidth: '40px', backgroundColor: '#23272d' }}>
          {Array.from({ length: lineCount }, (_, i) => <div key={i}>{i + 1}</div>)}
        </div>
        <Editor
          ref={editorRef}
          value={code}
          onValueChange={handleCodeChange}
          highlight={highligherWithSuggestion}
          padding={16}
          className="editor-container flex-1"
          textareaClassName="editor-textarea"
          preClassName="editor-pre"
          onKeyDown={handleKeyDown}
          onScroll={syncScroll}
        />
      </div>
       <div className="mt-4 text-xs text-gray-500 text-center">
            Press <kbd className="px-2 py-1 text-xs font-semibold text-gray-300 bg-gray-700 border border-gray-600 rounded-md">Tab</kbd> to accept suggestion.
       </div>
    </div>
  );
};

export default CodeEditorView;