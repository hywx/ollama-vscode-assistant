/**
 * 聊天视图提供者
 * 管理 AI 聊天Webview 面板
 */

import * as vscode from 'vscode';
import { apiClient, ChatMessage } from '../utils/api';

/**
 * 聊天视图提供者类
 */
export class ChatViewProvider implements vscode.WebviewViewProvider {
    public static readonly viewType = 'ollama-assistant.chatView';
    private _view?: vscode.WebviewView;
    private _messages: ChatMessage[] = [];
    private _isGenerating: boolean = false;
    private _abortController?: AbortController;

    constructor(private readonly _extensionUri: vscode.Uri) {}

    /**
     * 解析 Webview 视图
     */
    public resolveWebviewView(
        webviewView: vscode.WebviewView,
        context: vscode.WebviewViewResolveContext,
        _token: vscode.CancellationToken
    ) {
        this._view = webviewView;

        webviewView.webview.options = {
            enableScripts: true,
            localResourceRoots: [this._extensionUri]
        };

        webviewView.webview.html = this._getHtmlForWebview(webviewView.webview);

        // 处理来自 Webview 的消息
        webviewView.webview.onDidReceiveMessage(async (data) => {
            switch (data.type) {
                case 'sendMessage':
                    await this._handleSendMessage(data.message);
                    break;
                case 'stopGeneration':
                    this._stopGeneration();
                    break;
                case 'clearChat':
                    this._clearChat();
                    break;
                case 'getModels':
                    await this._sendModelList();
                    break;
            }
        });
    }

    /**
     * 处理发送消息
     */
    private async _handleSendMessage(message: string) {
        if (this._isGenerating || !message.trim()) {
            return;
        }

        // 获取当前选择的模型
        const config = vscode.workspace.getConfiguration('ollamaAssistant');
        const model = config.get<string>('selectedModel');

        if (!model) {
            this._postMessage({
                type: 'error',
                message: '请先选择一个模型'
            });
            return;
        }

        // 添加用户消息
        this._messages.push({ role: 'user', content: message });
        this._postMessage({
            type: 'userMessage',
            message: message
        });

        this._isGenerating = true;
        this._postMessage({ type: 'generationStarted' });

        try {
            // 使用流式请求
            await this._streamChat(model);
        } catch (error) {
            this._postMessage({
                type: 'error',
                message: error instanceof Error ? error.message : '发送消息失败'
            });
        } finally {
            this._isGenerating = false;
            this._postMessage({ type: 'generationStopped' });
        }
    }

    /**
     * 流式聊天
     */
    private async _streamChat(model: string) {
        const backendUrl = vscode.workspace.getConfiguration('ollamaAssistant')
            .get<string>('backendUrl') || 'http://localhost:8000';

        this._abortController = new AbortController();

        try {
            const response = await fetch(`${backendUrl}/api/chat`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                'Accept': 'text/event-stream'
                },
                body: JSON.stringify({
                    messages: this._messages,
                    model: model,
                    stream: true
                }),
                signal: this._abortController.signal
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const reader = response.body?.getReader();
            if (!reader) {
                throw new Error('No response body');
            }

            const decoder = new TextDecoder();
            let assistantMessage = '';

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                const chunk = decoder.decode(value);
                const lines = chunk.split('\n');

                for (const line of lines) {
                    if (line.startsWith('data: ')) {
                        try {
                            const data = JSON.parse(line.slice(6));
                            if (data.content) {
                                assistantMessage += data.content;
                this._postMessage({
                                    type: 'assistantMessageChunk',
                                    content: data.content
                                });
                            }if (data.done) {
                                break;
                            }
                        } catch {
                            // 忽略解析错误
                        }
                    }
                }
            }

            // 保存助手消息
            if (assistantMessage) {
                this._messages.push({ role: 'assistant', content: assistantMessage });
            }

            this._postMessage({ type: 'assistantMessageComplete' });
        } catch (error: unknown) {
            if (error instanceof Error && error.name === 'AbortError') {
                this._postMessage({ type: 'generationAborted' });
            } else {
                throw error;
            }
        }
    }

    /**
     * 停止生成
     */
    private _stopGeneration() {
        if (this._abortController) {
            this._abortController.abort();this._abortController = undefined;
        }
        this._isGenerating = false;}

    /**
     * 清空聊天
     */
    private _clearChat() {
        this._messages = [];
        this._postMessage({ type: 'chatCleared' });
    }

    /**
     * 发送模型列表
     */
    private async _sendModelList() {
        try {
            const models = await apiClient.getModels();
            const config = vscode.workspace.getConfiguration('ollamaAssistant');
            const selectedModel = config.get<string>('selectedModel');
            
            this._postMessage({
                type: 'modelList',
                models: models.map(m => m.name),
                selectedModel: selectedModel
            });
        } catch (error) {
            this._postMessage({
                type: 'error',
                message: '获取模型列表失败'
            });
        }
    }

    /**
     * 发送消息到 Webview
     */
    private _postMessage(message: any) {
        if (this._view) {
            this._view.webview.postMessage(message);
        }
    }

    /**
     * 获取 Webview HTML
     */
    private _getHtmlForWebview(webview: vscode.Webview): string {
        return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>AI聊天</title>
    <style>
        * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
        }
        
        body {
            font-family: var(--vscode-font-family);
            font-size: var(--vscode-font-size);
            color: var(--vscode-foreground);
            background-color: var(--vscode-editor-background);
            height: 100vh;
            display: flex;
            flex-direction: column;
        }
        
        .chat-container {
            flex: 1;
            overflow-y: auto;
            padding: 10px;
            display: flex;
            flex-direction: column;gap: 10px;
        }
        
        .message {
            padding: 10px 15px;
            border-radius: 8px;
            max-width: 85%;
            word-wrap: break-word;
            white-space: pre-wrap;
        }
        
        .message.user {
            background-color: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            align-self: flex-end;
        }
        
        .message.assistant {
            background-color: var(--vscode-editor-inactiveSelectionBackground);
            align-self: flex-start;
        }
        
        .message.error {
            background-color: var(--vscode-inputValidation-errorBackground);
            border: 1px solid var(--vscode-inputValidation-errorBorder);
            align-self: center;
        }
        
        .input-container {
            padding: 10px;
            border-top: 1px solid var(--vscode-panel-border);
            display: flex;
            gap: 8px;
        }
        
        #messageInput {
            flex: 1;
            padding: 8px 12px;
            border: 1px solid var(--vscode-input-border);
            background-color: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border-radius: 4px;
            font-size: inherit;
            font-family: inherit;resize: none;
            min-height: 36px;
            max-height: 120px;
        }
        
        #messageInput:focus {
            outline: 1px solid var(--vscode-focusBorder);
        }
        
        button {
            padding: 8px 16px;
            background-color: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            border: none;
            border-radius: 4px;
            cursor: pointer;
            font-size: inherit;
        }
        
        button:hover {
            background-color: var(--vscode-button-hoverBackground);
        }
        
        button:disabled {
            opacity: 0.5;
            cursor: not-allowed;
        }
        
        .toolbar {
            padding: 5px 10px;
            border-bottom: 1px solid var(--vscode-panel-border);
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        
        .toolbar button {
            padding: 4px 8px;
            font-size: 12px;
        }
        
        .status {
            font-size: 12px;
            color: var(--vscode-descriptionForeground);}
        
        .typing-indicator {
            display: inline-block;}
        
        .typing-indicator span {
            animation: blink 1.4s infinite both;
        }
        
        .typing-indicator span:nth-child(2) {
            animation-delay: 0.2s;
        }
        
        .typing-indicator span:nth-child(3) {
            animation-delay: 0.4s;
        }
        
        @keyframes blink {
            0%, 80%, 100% {
                opacity: 0;
            }
            40% {
                opacity: 1;
            }
        }
        
        .welcome {
            text-align: center;
            padding: 20px;
            color: var(--vscode-descriptionForeground);
        }
    </style>
</head>
<body>
    <div class="toolbar">
        <span class="status" id="status">就绪</span>
        <button id="clearBtn" title="清空聊天">清空</button></div>
    
    <div class="chat-container" id="chatContainer">
        <div class="welcome">
            <p>👋 你好！我是 AI 助手。</p>
            <p>输入消息开始聊天吧！</p>
        </div></div>
    
    <div class="input-container">
        <textarea 
            id="messageInput" 
            placeholder="输入消息..." 
            rows="1"></textarea>
        <button id="sendBtn">发送</button><button id="stopBtn" style="display: none;">停止</button>
    </div>
    
    <script>
        const vscode = acquireVsCodeApi();
        const chatContainer = document.getElementById('chatContainer');
        const messageInput = document.getElementById('messageInput');
        const sendBtn = document.getElementById('sendBtn');
        const stopBtn = document.getElementById('stopBtn');
        const clearBtn = document.getElementById('clearBtn');
        const status = document.getElementById('status');
        
        let currentAssistantMessage = null;
        let isGenerating = false;
        // 发送消息
        function sendMessage() {
            const message = messageInput.value.trim();
            if (message && !isGenerating) {
                vscode.postMessage({ type: 'sendMessage', message });
                messageInput.value = '';
                messageInput.style.height = 'auto';}
        }
        
        // 添加消息到聊天容器
        function addMessage(content, type) {
            // 移除欢迎消息
            const welcome = chatContainer.querySelector('.welcome');
            if (welcome) {
                welcome.remove();
            }
            
            const messageDiv = document.createElement('div');
            messageDiv.className = 'message ' + type;
            messageDiv.textContent = content;
            chatContainer.appendChild(messageDiv);
            chatContainer.scrollTop = chatContainer.scrollHeight;
            return messageDiv;
        }
        
        // 事件监听
        sendBtn.addEventListener('click', sendMessage);
        messageInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
            }
        });
        
        // 自动调整输入框高度
        messageInput.addEventListener('input', () => {
            messageInput.style.height = 'auto';
            messageInput.style.height = Math.min(messageInput.scrollHeight, 120) + 'px';
        });
        
        stopBtn.addEventListener('click', () => {
            vscode.postMessage({ type: 'stopGeneration' });
        });
        
        clearBtn.addEventListener('click', () => {
            vscode.postMessage({ type: 'clearChat' });
        });
        
        // 处理来自扩展的消息
        window.addEventListener('message', (event) => {
            const data = event.data;
            
            switch (data.type) {
                case 'userMessage':
                    addMessage(data.message, 'user');
                    break;
                    
                case 'assistantMessageChunk':
                    if (!currentAssistantMessage) {
                        currentAssistantMessage = addMessage('', 'assistant');
                    }
                    currentAssistantMessage.textContent += data.content;
                    chatContainer.scrollTop = chatContainer.scrollHeight;
                    break;
                    
                case 'assistantMessageComplete':
                    currentAssistantMessage = null;
                    break;
                    
                case 'generationStarted':
                    isGenerating = true;
                    sendBtn.style.display = 'none';
                    stopBtn.style.display = 'block';
                    messageInput.disabled = true;
                    status.innerHTML = '生成中 <span class="typing-indicator"><span>.</span><span>.</span><span>.</span></span>';
                    break;
                    
                case 'generationStopped':
                case 'generationAborted':
                    isGenerating = false;
                    sendBtn.style.display = 'block';
                    stopBtn.style.display = 'none';
                    messageInput.disabled = false;
                    status.textContent = '就绪';
                    currentAssistantMessage = null;
                    break;
                    
                case 'error':
                    addMessage('错误: ' + data.message, 'error');
                    break;case 'chatCleared':
                    chatContainer.innerHTML = '<div class="welcome"><p>👋 聊天已清空</p><p>输入消息开始新对话！</p></div>';
                    break;
            }
        });
        
        // 初始化
        vscode.postMessage({ type: 'getModels' });
    </script>
</body>
</html>`;}
}
