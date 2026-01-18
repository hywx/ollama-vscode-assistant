/**
 * 设置服务地址命令
 * 允许用户配置 Ollama 服务地址
 */

import * as vscode from 'vscode';
import { apiClient } from '../utils/api';

/**
 * 注册设置服务地址命令
 */
export function registerSetServerUrlCommand(context: vscode.ExtensionContext): vscode.Disposable {
    return vscode.commands.registerCommand('ollama-assistant.setServerUrl', async () => {
        // 获取当前配置
        const config = vscode.workspace.getConfiguration('ollamaAssistant');
        const currentUrl = config.get<string>('ollamaUrl') || 'http://localhost:11434';

        // 显示输入框让用户输入新的 URL
        const newUrl = await vscode.window.showInputBox({
            prompt: '请输入 Ollama 服务地址',
            value: currentUrl,
            placeHolder: 'http://localhost:11434',
            validateInput: (value) => {
                // 简单的 URL 验证
                try {
                    new URL(value);
                    return null;
                } catch {
                    return '请输入有效的 URL 地址';
                }
            }
        });

        if (!newUrl) {
            return; // 用户取消了输入
        }

        // 显示进度提示
        await vscode.window.withProgress(
            {
                location: vscode.ProgressLocation.Notification,
                title: '正在验证 Ollama 服务地址...',
                cancellable: false
            },
            async () => {
                try {
                    // 验证 URL
                    const result = await apiClient.validateOllamaUrl(newUrl);

                    if (result.is_valid) {
                        // 保存配置
                        await config.update('ollamaUrl', newUrl, vscode.ConfigurationTarget.Global);
                        
                        // 更新后端配置
                        await apiClient.updateConfig({ ollama_url: newUrl });

                        vscode.window.showInformationMessage(
                            `Ollama 服务地址已更新！发现 ${result.models.length} 个模型。`
                        );

                        // 如果有模型，提示用户选择
                        if (result.models.length > 0) {
                            const selectNow = await vscode.window.showInformationMessage(
                                '是否现在选择一个模型？',
                                '是',
                                '否'
                            );
                            if (selectNow === '是') {
                                vscode.commands.executeCommand('ollama-assistant.selectModel');
                            }
                        }
                    } else {
                        // 询问是否仍要保存
                        const saveAnyway = await vscode.window.showWarningMessage(
                            `无法连接到 Ollama 服务: ${result.message}。是否仍要保存此地址？`,
                            '保存',
                            '取消'
                        );
                        if (saveAnyway === '保存') {
                            await config.update('ollamaUrl', newUrl, vscode.ConfigurationTarget.Global);
                            vscode.window.showInformationMessage('地址已保存，但连接验证失败。');
                        }
                    }
                } catch (error) {
                    vscode.window.showErrorMessage(
                        `验证失败: ${error instanceof Error ? error.message : '未知错误'}`
                    );
                }
            }
        );
    });
}
