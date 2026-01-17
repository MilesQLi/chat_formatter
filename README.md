# Chat Viewer

A clean, elegant web UI for viewing chat conversation logs in JSON format. Supports conversations with tool calls, thinking blocks, and markdown formatting.

![Chat Viewer Screenshot](screenshot.png)

## Features

- **Multiple Input Methods**: Paste JSON directly or drag-and-drop/upload files
- **Role-Based Styling**: Distinct visual styles for System, User, Assistant, and Tool messages
- **Tool Call Display**: Collapsible tool calls with formatted JSON arguments
- **Thinking Blocks**: View AI reasoning process in collapsible sections
- **Markdown Support**: Full markdown rendering including:
  - Code blocks with syntax highlighting
  - Tables
  - Lists
  - Bold/italic text
- **Dark Theme**: Easy on the eyes with a modern dark interface
- **Responsive Design**: Works on desktop and mobile devices

## Usage

1. Open `index.html` in any modern web browser
2. Either:
   - **Paste**: Click "Paste JSON" tab, paste your chat JSON, and click "Render Chat"
   - **Upload**: Click "Upload File" tab, then drag-and-drop or browse to select a file

**Keyboard Shortcut**: Press `Ctrl+Enter` in the paste textarea to render

## Supported Format

The viewer expects JSON in this format:

```json
{
  "messages": [
    {
      "role": "system",
      "content": "System prompt here..."
    },
    {
      "role": "user",
      "content": "User message here..."
    },
    {
      "role": "assistant",
      "content": "Assistant response...",
      "tool_calls": [
        {
          "id": "call_123",
          "type": "function",
          "function": {
            "name": "tool_name",
            "arguments": "{\"arg\": \"value\"}"
          }
        }
      ],
      "thinking_blocks": [
        {
          "type": "thinking",
          "thinking": "AI reasoning here..."
        }
      ]
    },
    {
      "role": "tool",
      "content": "{\"result\": \"data\"}",
      "tool_call_id": "call_123"
    }
  ]
}
```

### Message Roles

| Role | Description |
|------|-------------|
| `system` | System prompts and instructions |
| `user` | Human user messages |
| `assistant` | AI assistant responses |
| `tool` | Tool/function call results |

### Optional Fields

- `tool_calls`: Array of function calls made by the assistant
- `thinking_blocks`: Array of reasoning/thought process blocks
- `tool_call_id`: Links a tool result to its corresponding call

## Files

```
chat_formatter/
├── index.html        # Main HTML structure
├── styles.css        # Styling and theme
├── app.js            # JavaScript logic
├── example_chat.json # Example conversation
└── README.md         # This file
```

## Example

An example chat file is included at `example_chat.json`. It demonstrates:
- Multi-turn conversation
- Tool calls (list_files, write_file, execute_command)
- Tool results
- Thinking blocks
- Code blocks with syntax highlighting
- Markdown tables

## Browser Compatibility

Works in all modern browsers:
- Chrome/Edge (recommended)
- Firefox
- Safari

## Dependencies

Uses CDN-hosted libraries (no installation required):
- [highlight.js](https://highlightjs.org/) - Syntax highlighting
- [marked](https://marked.js.org/) - Markdown parsing
