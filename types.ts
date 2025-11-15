
export enum AppMode {
  Code = 'code',
  Agent = 'agent',
  Plan = 'plan',
}

export type FilesystemOperationAction = 'create' | 'edit' | 'delete';

export interface FilesystemOperation {
  action: FilesystemOperationAction;
  filePath: string;
  newContent?: string; // Optional for delete
}

export interface ChatMessage {
  sender: 'user' | 'ai';
  text: string;
  isEditConfirmation?: boolean;
  proposedOperations?: FilesystemOperation[];
  isPlanConfirmation?: boolean;
  proposedPlan?: MindMapNode;
  isChoiceConfirmation?: boolean;
  originalPrompt?: string;
}

export interface MindMapNode {
  name: string;
  children?: MindMapNode[];
}

export type FileTreeNode = {
  name:string;
  type: 'file' | 'folder';
  path: string;
  children?: FileTreeNode[];
};

export type AgentResponse = 
  | { type: 'chat'; content: string }
  | { type: 'filesystem'; summary: string; operations: FilesystemOperation[] }
  | { type: 'plan'; content: string; plan: MindMapNode }
  | { type: 'choice'; content: string; originalPrompt: string };

export type AutocompleteMode = 'ai' | 'basic';