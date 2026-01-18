/**
 * 代码补全提供者
 * 监听编辑器输入事件，提供 AI 代码补全（类似通义灵码）
 */

import * as vscode from 'vscode';
import { apiClient, CompleteLine } from '../utils/api';

// 全局状态管理
let currentCompletion: {
    lines: string[];
    currentIndex: number;
    startPosition: vscode.Position;
    decorationType: vscode.TextEditorDecorationType;
} | null = null;

/**
 * 代码补全提供者类
 */
export class CompletionProvider implements vscode.InlineCompletionItemProvider {
    private _debounceTimer?: NodeJS.Timeout;
    private _lastCompletionRequest?: AbortController;
    private _isRequesting: boolean = false;

    constructor() {}

    /**
     * 提供内联补全项
     */
    async provideInlineCompletionItems(
        document: vscode.TextDocument,
        position: vscode.Position,
        context: vscode.InlineCompletionContext,
        token: vscode.CancellationToken
    ): Promise<vscode.InlineCompletionItem[] | vscode.InlineCompletionList | null> {
        // 检查是否启用自动补全
        const config = vscode.workspace.getConfiguration('ollamaAssistant');
        const enableAutoComplete = config.get<boolean>('enableAutoComplete');
        
        if (!enableAutoComplete) {
            return null;
        }

        // 获取选择的模型
        const model = config.get<string>('selectedModel');
        if (!model) {
            return null;
        }

        // 防止重复请求
        if (this._isRequesting) {
            return null;
        }

        // 取消之前的请求
        if (this._lastCompletionRequest) {
            this._lastCompletionRequest.abort();
        }

        // 获取当前行的文本
        const currentLine = document.lineAt(position.line).text;
        const linePrefix = currentLine.substring(0, position.character);
        
        // 只在行尾或空白处触发
        if (linePrefix.trim().length === 0 || position.character < currentLine.length) {
            // 如果不在行尾，不触发自动补全
            if (position.character < currentLine.length && currentLine[position.character].trim() !== '') {
                return null;
            }
        }

        // 获取代码上下文
        const codeContext = this._getCodeContext(document, position);
        if (!codeContext.trim()) {
            return null;
        }

        // 获取语言
        const language = document.languageId;

        // 防抖处理
        return new Promise((resolve) => {
            if (this._debounceTimer) {
                clearTimeout(this._debounceTimer);
            }

            const delay = config.get<number>('completionDelay', 500);
            
            this._debounceTimer = setTimeout(async () => {
                try {
                    this._isRequesting = true;
                    
                    // 请求补全
                    const response = await apiClient.complete({
                        code: codeContext,
                        language: language,
                        model: model,
                        cursor_position: {
                            line: position.line,
                            character: position.character
                        },
                        max_lines: 10
                    });

                    this._isRequesting = false;

                    if (token.isCancellationRequested) {
                        resolve(null);
                        return;
                    }

                    if (!response.full_completion || !response.is_valid) {
                        resolve(null);
                        return;
                    }

                    // 创建补全项
                    const completionItem = new vscode.InlineCompletionItem(
                        response.full_completion,
                        new vscode.Range(position, position)
                    );

                    resolve([completionItem]);
                } catch (error) {
                    this._isRequesting = false;
                    console.error('补全请求失败:', error);
                    resolve(null);
                }
            }, delay);
        });
    }

    /**
     * 获取代码上下文
     */
    private _getCodeContext(document: vscode.TextDocument, position: vscode.Position): string {
        // 获取光标前的代码（最多 50 行）
        const startLine = Math.max(0, position.line - 50);
        const range = new vscode.Range(
            new vscode.Position(startLine, 0),
            position
        );
        return document.getText(range);
    }
}

/**
 * 注册补全提供者
 */
export function registerCompletionProvider(context: vscode.ExtensionContext): vscode.Disposable {
    const provider = new CompletionProvider();
    
    const disposable = vscode.languages.registerInlineCompletionItemProvider(
        { pattern: '**' },  // 所有文件
        provider
    );

    // 注册逐行采纳命令
    const acceptLineCommand = vscode.commands.registerCommand('ollama-assistant.acceptNextLine', () => {
        acceptNextLine();
    });

    context.subscriptions.push(disposable, acceptLineCommand);
    
    return disposable;
}

/**
 * 采纳下一行补全
 */
async function acceptNextLine() {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
        return;
    }

    // 触发内联补全
    await vscode.commands.executeCommand('editor.action.inlineSuggest.trigger');
}

/**
 * 注册手动触发补全命令
 */
export function registerTriggerCompletionCommand(context: vscode.ExtensionContext): vscode.Disposable {
    return vscode.commands.registerCommand('ollama-assistant.triggerCompletion', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            return;
        }

        const config = vscode.workspace.getConfiguration('ollamaAssistant');
        const model = config.get<string>('selectedModel');

        if (!model) {
            vscode.window.showWarningMessage('请先选择一个模型');
            return;
        }

        const document = editor.document;
        const position = editor.selection.active;

        // 获取代码上下文
        const startLine = Math.max(0, position.line - 50);
        const range = new vscode.Range(
            new vscode.Position(startLine, 0),
            position
        );
        const codeContext = document.getText(range);

        if (!codeContext.trim()) {
            return;
        }

        try {
            // 显示进度
            const response = await vscode.window.withProgress(
                {
                    location: vscode.ProgressLocation.Notification,
                    title: '正在生成代码补全...',
                    cancellable: true
                },
                async (progress, token) => {
                    return await apiClient.complete({
                        code: codeContext,
                        language: document.languageId,
                        model: model,
                        cursor_position: {
                            line: position.line,
                            character: position.character
                        },
                        max_lines: 10
                    });
                }
            );

            if (!response.full_completion) {
                vscode.window.showInformationMessage('没有可用的补全建议');
                return;
            }

            // 显示预览并支持逐行采纳
            await showCompletionPreview(editor, position, response.full_completion, response.completions);} catch (error) {
            vscode.window.showErrorMessage(
                `补全失败: ${error instanceof Error ? error.message : '未知错误'}`
            );
        }
    });
}

/**
 * 显示补全预览并支持逐行采纳
 */
async function showCompletionPreview(
    editor: vscode.TextEditor,
    position: vscode.Position,
    fullCompletion: string,
    completionLines: CompleteLine[]
) {
    const lines = fullCompletion.split('\n');
    
    // 创建装饰类型（灰色预览文本）
    const decorationType = vscode.window.createTextEditorDecorationType({
        after: {
            color: new vscode.ThemeColor('editorGhostText.foreground'),
            fontStyle: 'italic'
        }
    });

    // 保存当前补全状态
    currentCompletion = {
        lines: lines,
        currentIndex: 0,
        startPosition: position,
        decorationType: decorationType
    };

    // 显示第一行预览
    updatePreview(editor);

    // 显示提示信息
    vscode.window.showInformationMessage(
        '按 Tab 采纳当前行，Shift+Tab 采纳全部，Esc 取消',
        { modal: false }
    );
}

/**
 * 更新预览显示
 */
function updatePreview(editor: vscode.TextEditor) {
    if (!currentCompletion) {
        return;
    }

    const { lines, currentIndex, startPosition, decorationType } = currentCompletion;

    if (currentIndex >= lines.length) {
        // 所有行已采纳
        clearPreview();
        return;
    }

    // 显示当前行的预览
    const currentLine = lines[currentIndex];
    const decoration = {
        range: new vscode.Range(startPosition, startPosition),
        renderOptions: {
            after: {
                contentText: currentLine
            }
        }
    };

    editor.setDecorations(decorationType, [decoration]);
}

/**
 * 清除预览
 */
function clearPreview() {
    if (currentCompletion) {
        currentCompletion.decorationType.dispose();
        currentCompletion = null;
    }
}

/**
 * 采纳当前行
 */
async function acceptCurrentLine(editor: vscode.TextEditor) {
    if (!currentCompletion) {
        return;
    }

    const { lines, currentIndex, startPosition } = currentCompletion;
    
    if (currentIndex >= lines.length) {
        clearPreview();
        return;
    }

    const lineToInsert = lines[currentIndex];
    await editor.edit((editBuilder) => {
        editBuilder.insert(startPosition, lineToInsert + '\n');
    });

    // 移动到下一行
    currentCompletion.currentIndex++;
    currentCompletion.startPosition = new vscode.Position(
        startPosition.line + 1,
        0
    );

    // 更新预览
    if (currentCompletion.currentIndex < lines.length) {
        updatePreview(editor);
    } else {
        clearPreview();
    }
}

/**
 * 采纳所有剩余行
 */
async function acceptAllLines(editor: vscode.TextEditor) {
    if (!currentCompletion) {
        return;
    }

    const { lines, currentIndex, startPosition } = currentCompletion;
    const remainingLines = lines.slice(currentIndex);
    
    if (remainingLines.length === 0) {
        clearPreview();
        return;
    }

    await editor.edit((editBuilder) => {
        editBuilder.insert(startPosition, remainingLines.join('\n') + '\n');
    });

    clearPreview();
}

/**
 * 注册快捷键处理
 */
export function registerCompletionKeybindings(context: vscode.ExtensionContext) {
    // Tab: 采纳当前行
    const acceptLineDisposable = vscode.commands.registerCommand('ollama-assistant.acceptCompletionLine', async () => {
        const editor = vscode.window.activeTextEditor;
        if (editor && currentCompletion) {
            await acceptCurrentLine(editor);
        }
    });

    // Shift+Tab: 采纳全部
    const acceptAllDisposable = vscode.commands.registerCommand('ollama-assistant.acceptCompletionAll', async () => {
        const editor = vscode.window.activeTextEditor;
        if (editor && currentCompletion) {
            await acceptAllLines(editor);
        }
    });

    // Esc: 取消
    const cancelDisposable = vscode.commands.registerCommand('ollama-assistant.cancelCompletion', () => {
        clearPreview();
    });

    context.subscriptions.push(acceptLineDisposable, acceptAllDisposable, cancelDisposable);
}
