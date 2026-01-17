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

// Parse JSON and render chat
function parseAndRender(jsonText) {
    try {
        const data = JSON.parse(jsonText);
        const messages = data.messages || data;

        if (!Array.isArray(messages)) {
            throw new Error('Expected messages array');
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
