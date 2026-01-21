// Configure marked for markdown rendering
marked.setOptions({
    highlight: function(code, lang) {
        if (lang && hljs.getLanguage(lang)) {
            return hljs.highlight(code, { language: lang }).value;
        }
        return hljs.highlightAuto(code).value;
    },
    breaks: true,
    gfm: true
});

// DOM Elements
const jsonInput = document.getElementById('json-input');
const renderBtn = document.getElementById('render-btn');
const fileInput = document.getElementById('file-input');
const dropZone = document.getElementById('drop-zone');
const chatContainer = document.getElementById('chat-container');
const emptyState = document.getElementById('empty-state');
const tabBtns = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');

// Template elements
const inputPathEl = document.getElementById('input-path');
const outputPathEl = document.getElementById('output-path');
const saveTemplateBtn = document.getElementById('save-template-btn');
const templateFileInput = document.getElementById('template-file-input');
const presetBtns = document.querySelectorAll('.preset-btn');

// Current template configuration
let currentTemplate = {
    inputPath: '',
    outputPath: ''
};

// Tab switching
tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        const tabId = btn.dataset.tab;

        tabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        tabContents.forEach(content => {
            content.classList.add('hidden');
        });
        document.getElementById(`${tabId}-tab`).classList.remove('hidden');
    });
});

// Render button click
renderBtn.addEventListener('click', () => {
    const jsonText = jsonInput.value.trim();
    if (jsonText) {
        parseAndRender(jsonText);
    }
});

// File input change
fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        readFile(file);
    }
});

// Drag and drop
dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('drag-over');
});

dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('drag-over');
});

dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');

    const file = e.dataTransfer.files[0];
    if (file) {
        readFile(file);
    }
});

// Read file contents
function readFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        parseAndRender(e.target.result);
    };
    reader.onerror = () => {
        showError('Failed to read file');
    };
    reader.readAsText(file);
}

// Get value from object using dot notation path (supports array indexing like choices[0])
function getByPath(obj, path) {
    if (!path) return obj;

    const parts = path.split('.').flatMap(part => {
        // Handle array indexing like choices[0]
        const match = part.match(/^([^\[]+)(?:\[(\d+)\])?$/);
        if (match) {
            const [, key, index] = match;
            return index !== undefined ? [key, parseInt(index)] : [key];
        }
        return [part];
    });

    let current = obj;
    for (const part of parts) {
        if (current === undefined || current === null) return undefined;
        current = current[part];
    }
    return current;
}

// Parse JSON and render chat
function parseAndRender(jsonText) {
    try {
        const data = JSON.parse(jsonText);
        let messages = [];

        // Try template paths first
        if (currentTemplate.inputPath) {
            const inputMessages = getByPath(data, currentTemplate.inputPath);
            if (Array.isArray(inputMessages)) {
                messages = [...inputMessages];
            }
        }

        // If no template or template didn't work, fall back to standard detection
        if (messages.length === 0) {
            if (Array.isArray(data.messages)) {
                messages = data.messages;
            } else if (Array.isArray(data.input_data)) {
                messages = data.input_data;
            } else if (Array.isArray(data)) {
                messages = data;
            }
        }

        // Try to extract output message if template specifies it
        if (currentTemplate.outputPath) {
            const outputData = getByPath(data, currentTemplate.outputPath);
            if (outputData) {
                // Handle different output formats
                if (outputData.role && outputData.content !== undefined) {
                    messages.push(outputData);
                } else if (outputData.choices && Array.isArray(outputData.choices)) {
                    // OpenAI-style response
                    for (const choice of outputData.choices) {
                        if (choice.message) {
                            messages.push(choice.message);
                        }
                    }
                } else if (outputData.content) {
                    messages.push({ role: 'assistant', content: outputData.content });
                }
            }
        } else if (!currentTemplate.inputPath) {
            // Auto-detect output_data for common formats
            if (data.output_data?.choices) {
                for (const choice of data.output_data.choices) {
                    if (choice.message) {
                        messages.push(choice.message);
                    }
                }
            }
        }

        if (!Array.isArray(messages) || messages.length === 0) {
            throw new Error('No messages found. Try setting a template path.');
        }

        renderChat(messages);
    } catch (err) {
        showError(`Parse error: ${err.message}`);
    }
}

// Show error message
function showError(message) {
    chatContainer.innerHTML = `<div class="error-message">${escapeHtml(message)}</div>`;
}

// Get avatar content based on role
function getAvatar(role) {
    const avatars = {
        system: '⚙️',
        user: 'U',
        assistant: 'A',
        tool: '🔧'
    };
    return avatars[role] || '?';
}

// Get display name for role
function getRoleName(role, toolCallId) {
    if (role === 'tool' && toolCallId) {
        return 'Tool Result';
    }
    const names = {
        system: 'System',
        user: 'User',
        assistant: 'Assistant',
        tool: 'Tool'
    };
    return names[role] || role;
}

// Escape HTML
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Render markdown content
function renderMarkdown(content) {
    if (!content) return '';
    return marked.parse(content);
}

// Render tool calls
function renderToolCalls(toolCalls) {
    if (!toolCalls || !toolCalls.length) return '';

    return `
        <div class="tool-calls">
            ${toolCalls.map(call => {
                const funcName = call.function?.name || 'unknown';
                const args = call.function?.arguments || '{}';
                let formattedArgs;

                try {
                    formattedArgs = JSON.stringify(JSON.parse(args), null, 2);
                } catch {
                    formattedArgs = args;
                }

                return `
                    <div class="tool-call" onclick="this.classList.toggle('expanded')">
                        <div class="tool-call-header">
                            <span class="expand-icon">▶</span>
                            <span class="tool-call-icon">⚡</span>
                            <span class="tool-call-name">${escapeHtml(funcName)}</span>
                            <span class="tool-call-id">${escapeHtml(call.id || '')}</span>
                        </div>
                        <div class="tool-call-args">
                            <pre><code class="language-json">${escapeHtml(formattedArgs)}</code></pre>
                        </div>
                    </div>
                `;
            }).join('')}
        </div>
    `;
}

// Render thinking blocks
function renderThinkingBlocks(thinkingBlocks) {
    if (!thinkingBlocks || !thinkingBlocks.length) return '';

    return thinkingBlocks.map(block => {
        const thinking = block.thinking || '';
        return `
            <div class="thinking-block" onclick="this.classList.toggle('expanded')">
                <div class="thinking-header">
                    <span class="thinking-icon">💭</span>
                    <span class="thinking-label">Thinking</span>
                    <span class="expand-icon">▶</span>
                </div>
                <div class="thinking-content">
                    ${renderMarkdown(thinking)}
                </div>
            </div>
        `;
    }).join('');
}

// Render a single message
function renderMessage(msg, index) {
    const role = msg.role || 'unknown';
    const content = msg.content || '';
    const toolCalls = msg.tool_calls;
    const thinkingBlocks = msg.thinking_blocks;
    const toolCallId = msg.tool_call_id;

    // For tool results, try to parse JSON content
    let displayContent = content;
    if (role === 'tool' && content) {
        try {
            const parsed = JSON.parse(content);
            displayContent = '```json\n' + JSON.stringify(parsed, null, 2) + '\n```';
        } catch {
            // Keep as is if not JSON
        }
    }

    const hasContent = content || toolCalls?.length || thinkingBlocks?.length;
    if (!hasContent && role === 'assistant') {
        // Skip empty assistant messages (tool-only turns) unless they have tool calls
        if (!toolCalls?.length) return '';
    }

    return `
        <div class="message ${role}" data-index="${index}">
            <div class="message-wrapper">
                <div class="message-avatar">${getAvatar(role)}</div>
                <div class="message-content">
                    <div class="message-header">
                        <span class="message-role">${getRoleName(role, toolCallId)}</span>
                    </div>
                    ${thinkingBlocks?.length ? renderThinkingBlocks(thinkingBlocks) : ''}
                    ${displayContent ? `
                        <div class="message-body${role === 'system' ? '' : ''}">
                            ${renderMarkdown(displayContent)}
                            ${role === 'system' ? '<div class="expand-toggle" onclick="event.stopPropagation(); this.parentElement.classList.toggle(\'expanded\')">Show more</div>' : ''}
                        </div>
                    ` : ''}
                    ${toolCalls?.length ? renderToolCalls(toolCalls) : ''}
                </div>
            </div>
        </div>
    `;
}

// Render the full chat
function renderChat(messages) {
    emptyState.style.display = 'none';

    const html = `
        <div class="messages-list">
            ${messages.map((msg, i) => renderMessage(msg, i)).join('')}
        </div>
    `;

    chatContainer.innerHTML = html;

    // Apply syntax highlighting to code blocks
    chatContainer.querySelectorAll('pre code').forEach(block => {
        hljs.highlightElement(block);
    });
}

// Keyboard shortcut: Ctrl+Enter to render
jsonInput.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === 'Enter') {
        renderBtn.click();
    }
});

// Template functionality
inputPathEl.addEventListener('input', () => {
    currentTemplate.inputPath = inputPathEl.value.trim();
});

outputPathEl.addEventListener('input', () => {
    currentTemplate.outputPath = outputPathEl.value.trim();
});

// Preset buttons
presetBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        const inputPath = btn.dataset.input || '';
        const outputPath = btn.dataset.output || '';
        inputPathEl.value = inputPath;
        outputPathEl.value = outputPath;
        currentTemplate.inputPath = inputPath;
        currentTemplate.outputPath = outputPath;
    });
});

// Save template as JSON file
saveTemplateBtn.addEventListener('click', () => {
    const template = {
        _type: 'chat_viewer_template',
        inputPath: currentTemplate.inputPath,
        outputPath: currentTemplate.outputPath
    };
    const blob = new Blob([JSON.stringify(template, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'chat_template.json';
    a.click();
    URL.revokeObjectURL(url);
});

// Load template from file
templateFileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const template = JSON.parse(e.target.result);
                if (template._type === 'chat_viewer_template') {
                    inputPathEl.value = template.inputPath || '';
                    outputPathEl.value = template.outputPath || '';
                    currentTemplate.inputPath = template.inputPath || '';
                    currentTemplate.outputPath = template.outputPath || '';
                } else {
                    showError('Invalid template file');
                }
            } catch (err) {
                showError(`Template parse error: ${err.message}`);
            }
        };
        reader.readAsText(file);
    }
});
