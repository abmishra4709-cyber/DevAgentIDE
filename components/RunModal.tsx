
import React, { useState, useEffect, useRef } from 'react';
import { X, RefreshCw } from 'lucide-react';

// --- Helper Functions for Bundling ---

const resolvePath = (basePath: string, relativePath: string): string => {
  if (relativePath.startsWith('/')) {
    return relativePath;
  }
  const baseParts = basePath.split('/').filter(p => p);
  baseParts.pop(); // remove filename

  const relParts = relativePath.split('/').filter(p => p);

  for (const part of relParts) {
    if (part === '.') continue;
    if (part === '..') {
      baseParts.pop();
    } else {
      baseParts.push(part);
    }
  }
  return '/' + baseParts.join('/');
};

/**
 * Bundles the project files into a single, self-contained HTML string for previewing.
 * This function inlines local CSS and JavaScript files directly into the index.html.
 * NOTE: This approach does not support ES modules that import from other local files,
 * as inline module scripts cannot resolve relative paths. This is a trade-off for robustness.
 */
const bundleProject = (fileContents: Record<string, string>): { html: string } => {
  const entryHtmlPath = '/index.html';

  if (!fileContents[entryHtmlPath]) {
    return {
      html: `<div style="font-family: sans-serif; padding: 2rem; color: #f3f4f6; background-color: #1f2937; height: 100vh;">
               <h1>Error</h1>
               <p>No /index.html file found. The "Run" feature requires an index.html file to start.</p>
             </div>`,
    };
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(fileContents[entryHtmlPath], 'text/html');

  // Inline stylesheets
  doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href]').forEach(link => {
    const href = link.getAttribute('href');
    if (href && !href.startsWith('http') && !href.startsWith('data:')) {
      const resolvedPath = resolvePath(entryHtmlPath, href);
      if (fileContents[resolvedPath]) {
        const style = doc.createElement('style');
        style.textContent = fileContents[resolvedPath];
        link.parentNode?.replaceChild(style, link);
      }
    }
  });

  // Inline scripts
  doc.querySelectorAll<HTMLScriptElement>('script[src]').forEach(script => {
    const src = script.getAttribute('src');
    if (src && !src.startsWith('http') && !src.startsWith('data:')) {
      const resolvedPath = resolvePath(entryHtmlPath, src);
      if (fileContents[resolvedPath]) {
        const newScript = doc.createElement('script');
        // Copy attributes like type="module", async, defer, but not src
        for (const { name, value } of script.attributes) {
          if (name.toLowerCase() !== 'src') {
            newScript.setAttribute(name, value);
          }
        }
        newScript.textContent = fileContents[resolvedPath];
        script.parentNode?.replaceChild(newScript, script);
      }
    }
  });

  return { html: new XMLSerializer().serializeToString(doc) };
};


// --- Component ---

interface RunModalProps {
  isOpen: boolean;
  onClose: () => void;
  fileContents: Record<string, string>;
}

const RunModal: React.FC<RunModalProps> = ({ isOpen, onClose, fileContents }) => {
  const [srcDoc, setSrcDoc] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const buildProject = () => {
    setIsLoading(true);
    // Use a short timeout to allow the loading state to render before the potentially blocking work of bundling.
    setTimeout(() => { 
      try {
        const { html } = bundleProject(fileContents);
        setSrcDoc(html);
      } catch(e) {
        console.error("Error bundling project:", e);
        setSrcDoc('<div style="font-family: sans-serif; padding: 2rem; color: #f3f4f6;"><h1>Build Error</h1><p>Could not build project. Check console for details.</p></div>')
      } finally {
        setIsLoading(false);
      }
    }, 50);
  };
  
  useEffect(() => {
    if (isOpen) {
      buildProject();
    } else {
      setSrcDoc(''); // Clear content when closing
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div 
        className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 sm:p-8"
        onClick={onClose}
    >
      <div 
        className="bg-gray-800 border border-gray-700 rounded-lg shadow-2xl shadow-black/50 w-full h-full flex flex-col"
        onClick={e => e.stopPropagation()}
    >
        <header className="flex items-center justify-between p-2 sm:p-3 border-b border-gray-700 flex-shrink-0">
          <h3 className="text-base sm:text-lg font-semibold text-white">Project Preview</h3>
          <div className="flex items-center gap-2">
             <button onClick={buildProject} disabled={isLoading} className="p-2 rounded-md hover:bg-gray-700 disabled:opacity-50 disabled:cursor-wait transition-colors flex items-center gap-2 text-sm">
                <RefreshCw size={16} className={isLoading ? 'animate-spin' : ''} />
                <span className="hidden sm:inline">Refresh</span>
            </button>
            <button onClick={onClose} className="p-2 rounded-md hover:bg-gray-700">
                <X size={20} />
            </button>
          </div>
        </header>
        <main className="flex-1 bg-white overflow-hidden">
          {isLoading ? (
            <div className="w-full h-full flex items-center justify-center bg-gray-900 text-gray-400">
              <RefreshCw size={32} className="animate-spin" />
              <span className="ml-4 text-lg">Building...</span>
            </div>
          ) : (
            <iframe
                srcDoc={srcDoc}
                title="Project Preview"
                className="w-full h-full border-none"
                sandbox="allow-scripts allow-same-origin"
            />
          )}
        </main>
      </div>
    </div>
  );
};

export default RunModal;
