/**
 * 打开聊天窗口命令
 * 打开 AI 聊天面板
 */

import * as vscode from 'vscode';
import { ChatViewProvider } from '../views/ChatViewProvider';

/**
 * 注册打开聊天窗口命令
 */
export function registerOpenChatCommand(
    context: vscode.ExtensionContext,
    chatViewProvider: ChatViewProvider
): vscode.Disposable {
    return vscode.commands.registerCommand('ollama-assistant.openChat', async () => {
        // 聚焦到聊天视图
        await vscode.commands.executeCommand('ollama-assistant.chatView.focus');
    });
}
