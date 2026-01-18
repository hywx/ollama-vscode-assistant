/**
 * Ollama VS Code Assistant 插件入口
 * 注册所有命令和提供者
 */

import * as vscode from 'vscode';
import { registerSetServerUrlCommand } from './commands/setServerUrl';
import { registerSelectModelCommand } from './commands/selectModel';
import { registerOpenChatCommand } from './commands/openChat';
import { ChatViewProvider } from './views/ChatViewProvider';
import { registerCompletionProvider, registerTriggerCompletionCommand, registerCompletionKeybindings } from './providers/CompletionProvider';
import { apiClient } from './utils/api';

/**
 * 插件激活时调用
 */
export async function activate(context: vscode.ExtensionContext) {
    console.log('Ollama VS Code Assistant 已激活');

    // 创建聊天视图提供者
    const chatViewProvider = new ChatViewProvider(context.extensionUri);

    // 注册聊天视图
    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider(
            ChatViewProvider.viewType,
            chatViewProvider
        )
    );

    // 注册命令
    context.subscriptions.push(
        registerSetServerUrlCommand(context),
        registerSelectModelCommand(context),
        registerOpenChatCommand(context, chatViewProvider),
        registerTriggerCompletionCommand(context)
    );

    // 注册代码补全提供者
    context.subscriptions.push(
        registerCompletionProvider(context)
    );

    // 注册补全快捷键处理
    registerCompletionKeybindings(context);

    // 检查后端服务状态
    checkBackendHealth();

    // 监听配置变化
    context.subscriptions.push(
        vscode.workspace.onDidChangeConfiguration((e) => {
            if (e.affectsConfiguration('ollamaAssistant')) {
                apiClient.updateBaseUrl();
            }
        })
    );
}

/**
 * 检查后端服务健康状态
 */
async function checkBackendHealth() {
    try {
        const isHealthy = await apiClient.healthCheck();
        if (!isHealthy) {
            const action = await vscode.window.showWarningMessage(
                '无法连接到后端服务，请确保后端服务正在运行。',
                '配置服务地址'
            );
            if (action === '配置服务地址') {
                vscode.commands.executeCommand('ollama-assistant.setServerUrl');
            }
        }
    } catch (error) {
        // 静默处理
        console.log('后端服务健康检查失败:', error);
    }
}

/**
 * 插件停用时调用
 */
export function deactivate() {
    console.log('Ollama VS Code Assistant 已停用');
}
