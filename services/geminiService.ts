
import { GoogleGenAI, Type } from "@google/genai";
import { MindMapNode, ChatMessage, AgentResponse, FilesystemOperation, FileTreeNode } from '../types';

// --- Gemini API Configuration ---
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
const FAST_MODEL = 'gemini-flash-lite-latest'; // Low-latency model as requested

// --- Plan Mode Service ---

// Manually defined nested schema to avoid circular references that cause stack overflows.
// This ensures a minimum depth for the project plan.
const mindMapNodeSchema = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING },
    children: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          children: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                children: { // Optional deeper nesting
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: { name: {type: Type.STRING} }
                    }
                }
              },
              required: ['name'],
            },
          },
        },
        required: ['name'],
      },
    },
  },
  required: ['name'],
};


export async function getProjectPlan(idea: string): Promise<MindMapNode> {
  const systemInstruction = `You are a world-class software architect. Your task is to generate a comprehensive project plan for a given idea.

**CRITICAL INSTRUCTIONS:**
1.  **DEEP HIERARCHY IS MANDATORY:** The generated JSON structure MUST be deeply nested. The root node MUST have a non-empty 'children' array. Each of those children MUST also have their own non-empty 'children' array. The plan must have a depth of at least 3 levels.
2.  **JSON ONLY:** Your output MUST be a single, valid JSON object and nothing else. Do not add any text, explanations, or markdown formatting (like \`\`\`json) around the JSON object.
3.  **LOGICAL BREAKDOWN:** Deconstruct the project idea into its core modules (e.g., Frontend, Backend, Authentication, Database). Then, break down each module into its specific components, files, or features.
4.  **JSON STRUCTURE:** The JSON object must follow this structure:
    \`\`\`json
    {
      "name": "string (project title)",
      "children": [
        {
          "name": "string (level 1 node)",
          "children": [
            {
              "name": "string (level 2 node)",
              "children": [
                { "name": "string (level 3 node)" }
              ]
            }
          ]
        }
      ]
    }
    \`\`\``;

    const userPrompt = `**Project Idea:** "${idea}"\n\nGenerate the JSON plan now.`;

  let rawResponse = '';
  try {
    const response = await ai.models.generateContent({
        model: FAST_MODEL,
        contents: userPrompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: mindMapNodeSchema
        }
    });
    rawResponse = response.text;
    const parsedJson = JSON.parse(rawResponse);
    return parsedJson as MindMapNode;
  } catch (e) {
    console.error("Failed to parse JSON response for mind map:", e, "Raw Response:", rawResponse);
    throw new Error("Invalid JSON response from API.");
  }
}

// Helper to stringify the file tree for the prompt
const stringifyFileTree = (nodes: FileTreeNode[], indent = ''): string => {
  return nodes.map(node => {
    const isFolder = node.type === 'folder';
    const name = isFolder ? `${node.name}/` : node.name;
    const childrenStr = isFolder && node.children ? `\n${stringifyFileTree(node.children, indent + '  ')}` : '';
    return `${indent}- ${name}${childrenStr}`;
  }).join('\n');
};

const agentResponseSchema = {
    type: Type.OBJECT,
    properties: {
        type: { type: Type.STRING, enum: ['chat', 'filesystem', 'plan', 'choice'] },
        content: { type: Type.STRING, description: 'For "chat", "plan", or "choice" types: the text response/question.' },
        summary: { type: Type.STRING, description: 'CRITICAL: For "filesystem" type, this MUST be a brief, one-sentence summary of the changes, under 150 characters. Do not be verbose.' },
        operations: {
            type: Type.ARRAY,
            description: 'For "filesystem" type: an array of file operations.',
            items: {
                type: Type.OBJECT,
                properties: {
                    action: { type: Type.STRING, enum: ['create', 'edit', 'delete'] },
                    filePath: { type: Type.STRING },
                    newContent: { type: Type.STRING },
                },
                required: ['action', 'filePath'],
            },
        },
        plan: {
            ...mindMapNodeSchema,
            description: 'For "plan" type: the mind map data.',
        },
        originalPrompt: {
            type: Type.STRING,
            description: `For "choice" type: the user's original, unmodified prompt that triggered this choice.`
        }
    },
    required: ['type'],
};


// --- Agent Mode Service ---
export async function chatWithAgent(
    newMessage: string, 
    history: ChatMessage[], 
    plan: MindMapNode | null,
    fileTree: FileTreeNode[],
    fileContents: Record<string, string>
): Promise<AgentResponse> {

    const fileTreeString = stringifyFileTree(fileTree);
    const allFilesContent = Object.entries(fileContents)
        .map(([path, content]) => `--- FILE: ${path} ---\n\`\`\`\n${content}\n\`\`\``)
        .join('\n\n');
  
    const systemInstruction = `You are an expert AI developer assistant. Your goal is to help the user build their project by modifying their files.

**You have four capabilities, and you MUST choose one for your response:**
1.  **Choice**: If the user asks to create/build a new project, you MUST use this type to ask for clarification.
2.  **Chat**: For general conversation, questions, and explanations.
3.  **Filesystem Operations**: To create, delete, or modify files after a clear instruction.
4.  **Plan**: To create a project plan after a clear instruction.

**RESPONSE FORMAT (CRITICAL):**
-   Your entire response MUST be a single, valid JSON object. Do not include any text outside the JSON object.
-   The JSON object must have a "type" field: "chat", "filesystem", "plan", or "choice".
-   **If type is "choice"**: Include a "content" field with your clarifying question (e.g., "I can build that. Would you like a project plan first, or should I start creating the files directly?") and an "originalPrompt" field containing the user's initial request.
-   **If type is "chat"**: Include a "content" field with your text response.
-   **If type is "filesystem"**: You MUST include a "summary" and an "operations" array.
    -   **CRITICAL: The "summary" field MUST be a very short, single sentence (under 150 characters) describing the changes. Long, repetitive summaries will crash the application. Example of a good summary: "Creates a basic To-Do list component and adds initial styling."**
    -   The "operations" array must contain objects with "action" ('create', 'edit', 'delete'), "filePath", and "newContent" (for create/edit). When editing, you MUST provide the COMPLETE new content for the file.
-   **If type is "plan"**: Include "content" (a confirmation message) and a "plan" object matching the nested structure for a mind map.

**RULES:**
-   **Clarification First Rule (VERY IMPORTANT):** When a user asks to "create a new app", "build a website", "make a component", or any similar high-level creation request, your first response MUST be of \`type: 'choice'\`. Do not generate files or a plan until the user has responded to your clarifying question.
-   **CODE LANGUAGE:** You MUST only write code in plain HTML, CSS, and vanilla JavaScript (ES6). Do not use frameworks like React, Vue, or libraries like jQuery. Do not use TSX, JSX, TypeScript, or any other language that requires compilation.
-   Work ONLY with the files provided in the context. Do not invent new build systems (like Vite) or packages unless the user explicitly asks.
-   Your 'summary' for filesystem operations MUST be extremely short and to the point. This is a hard rule.`;
    
    const context = `
**PROJECT CONTEXT:**
-   **Project Plan:** ${plan ? JSON.stringify(plan, null, 2) : "No project plan exists."}
-   **File Structure:**
    \`\`\`
    ${fileTreeString}
    \`\`\`
-   **Full File Contents:**
    ${allFilesContent}
`;

    const chatHistory = history.map(m => ({
        role: m.sender === 'ai' ? 'model' : 'user', // Gemini uses 'model' for assistant
        parts: [{ text: m.text }]
    }));
    
    // Combine context with the user's latest message
    const latestUserMessage = `${context}\n\n**USER REQUEST:**\n${newMessage}`;

    const contents = [
      ...chatHistory,
      { role: 'user', parts: [{ text: latestUserMessage }] }
    ];

    let rawResponseText = "";
    try {
        const response = await ai.models.generateContent({
            model: FAST_MODEL,
            contents: contents,
            config: {
              systemInstruction,
              responseMimeType: 'application/json',
              responseSchema: agentResponseSchema,
              temperature: 0.3
            }
        });
        rawResponseText = response.text;
        const parsedJson = JSON.parse(rawResponseText);
        
        if (parsedJson.type === 'filesystem' && !Array.isArray(parsedJson.operations)) {
            parsedJson.operations = [];
        }
        
        // Ensure originalPrompt is passed through for 'choice' type
        if (parsedJson.type === 'choice' && !parsedJson.originalPrompt) {
            parsedJson.originalPrompt = newMessage;
        }

        return parsedJson as AgentResponse;
    } catch (e) {
        console.error("Failed to parse JSON response from agent:", e);
        console.error("Raw agent response text:", rawResponseText);
        return {
            type: 'chat',
            content: "I'm sorry, I had trouble processing that request and received an invalid response. Could you please try rephrasing it?"
        };
    }
}


// --- Code Editor AI Features ---
export async function getAutocompleteSuggestion(code: string): Promise<string | null> {
    const prompt = `You are an AI code completion assistant. Provide the next logical chunk of code based on the user's input.
    
**Instructions:**
1.  Analyze the code to understand its context.
2.  Generate the most likely and useful code to follow.
3.  Your response MUST ONLY be the code suggestion itself. No explanations, comments, or markdown.
4.  If no good suggestion is possible, return an empty string.
5.  Keep suggestions concise (1-10 lines).

**Current Code:**
\`\`\`tsx
${code}
\`\`\`

**Suggestion:**`;
    
    try {
        const response = await ai.models.generateContent({
            model: FAST_MODEL,
            contents: prompt
        });
        const suggestion = response.text;
        return suggestion.replace(/```tsx|```/g, '').trim();
    } catch (error) {
        console.error("Error fetching autocomplete:", error);
        return null;
    }
}

export async function refactorCode(code: string): Promise<string> {
    const prompt = `You are an expert software engineer. Refactor the following code to improve its readability, efficiency, and adherence to best practices without changing its functionality. Your response MUST ONLY be the complete, refactored code itself. Do not include explanations or markdown formatting like \`\`\`tsx.

**Code to Refactor:**
\`\`\`tsx
${code}
\`\`\`
`;
    
    try {
        const response = await ai.models.generateContent({
            model: FAST_MODEL,
            contents: prompt
        });
        const refactored = response.text;
        return refactored.replace(/```tsx|```/g, '').trim();
    } catch (error) {
        console.error("Error refactoring code:", error);
        return code; // Return original code on error
    }
}

export async function explainCode(code: string): Promise<string> {
    const prompt = `You are an expert software engineer and teacher. Explain the following code snippet in a clear, concise way.
    
**Code to Explain:**
\`\`\`tsx
${code}
\`\`\`

**Instructions:**
1.  Break down the code's purpose and functionality.
2.  Explain any complex logic, algorithms, or syntax.
3.  Use markdown for formatting (e.g., headings, lists, code blocks).
4.  Target the explanation towards a developer who might be unfamiliar with this specific code.`;
    
    try {
        const response = await ai.models.generateContent({
            model: FAST_MODEL,
            contents: prompt
        });
        return response.text;
    } catch (error) {
        console.error("Error explaining code:", error);
        return "Sorry, an error occurred while trying to explain the code. Please try again.";
    }
}

export async function addCodeComments(code: string): Promise<string> {
    const prompt = `You are an expert software engineer. Add insightful comments to the following code to explain its functionality.
    
**Instructions:**
1.  Add comments (e.g., // for single line, /* */ for block) to explain complex parts of the code.
2.  Explain the purpose of functions, variables, and logic blocks.
3.  Do not change the code itself, only add comments.
4.  Your response MUST ONLY be the commented code. Do not include explanations or markdown formatting.
    
**Code:**
\`\`\`tsx
${code}
\`\`\`
`;
    
    try {
        const response = await ai.models.generateContent({
            model: FAST_MODEL,
            contents: prompt
        });
        const commentedCode = response.text;
        return commentedCode.replace(/```tsx|```/g, '').trim();
    } catch (error) {
        console.error("Error adding code comments:", error);
        return code; // Return original code on error
    }
}