/**
 * 选择模型命令
 *允许用户从可用模型列表中选择一个模型
 */

import * as vscode from 'vscode';
import { apiClient, ModelInfo } from '../utils/api';

/**
 * 注册选择模型命令
 */
export function registerSelectModelCommand(context: vscode.ExtensionContext): vscode.Disposable {
    return vscode.commands.registerCommand('ollama-assistant.selectModel', async () => {
        try {
            // 显示加载提示
            const models = await vscode.window.withProgress(
                {
                    location: vscode.ProgressLocation.Notification,
                    title: '正在获取模型列表...',
                    cancellable: false
                },
                async () => {
                    return await apiClient.getModels();
                }
            );

            if (models.length === 0) {
                const configureNow = await vscode.window.showWarningMessage(
                    '未找到任何模型。请确保 Ollama 服务正在运行并且已安装模型。',
                    '配置服务地址',
                    '取消'
                );
                if (configureNow === '配置服务地址') {
                    vscode.commands.executeCommand('ollama-assistant.setServerUrl');
                }
                return;
            }

            // 创建快速选择项
            const items: vscode.QuickPickItem[] = models.map((model: ModelInfo) => ({
                label: model.name,
                description: model.size ? formatSize(model.size) : undefined,
                detail: model.modified_at ? `最后修改: ${formatDate(model.modified_at)}` : undefined
            }));

            // 获取当前选择的模型
            const config = vscode.workspace.getConfiguration('ollamaAssistant');
            const currentModel = config.get<string>('selectedModel');

            // 显示快速选择
            const selected = await vscode.window.showQuickPick(items, {
                placeHolder: '选择要使用的模型',
                title: 'Ollama 模型选择',
                matchOnDescription: true,
                matchOnDetail: true
            });

            if (!selected) {
                return; // 用户取消了选择
            }

            // 保存选择
            await config.update('selectedModel', selected.label, vscode.ConfigurationTarget.Global);
            
            // 更新后端配置
            await apiClient.selectModel(selected.label);

            vscode.window.showInformationMessage(`已选择模型: ${selected.label}`);
        } catch (error) {
            vscode.window.showErrorMessage(
                `获取模型列表失败: ${error instanceof Error ? error.message : '未知错误'}`
            );
        }
    });
}

/**
 * 格式化文件大小
 */
function formatSize(bytes: number): string {
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let size = bytes;
    let unitIndex = 0;
    
    while (size >= 1024 && unitIndex < units.length - 1) {
        size /= 1024;
        unitIndex++;
    }
    
    return `${size.toFixed(1)} ${units[unitIndex]}`;
}

/**
 * 格式化日期
 */
function formatDate(dateString: string): string {
    try {
        const date = new Date(dateString);
        return date.toLocaleString();
    } catch {
        return dateString;
    }
}
