# Ollama VS Code Assistant使用说明

## 代码补全功能使用指南

### 自动补全模式（类似通义灵码）

代码补全功能已经升级，现在提供两种使用方式：

#### 1. 自动触发补全

当您在编辑器中输入代码时，插件会自动：
- 在行尾或空白处触发补全请求
- 延迟 500ms（可配置）后发送请求
- 以灰色文本显示建议的补全内容

**使用内联补全（推荐）：**
- 系统会自动显示灰色的补全建议
- 按 `Tab` 键采纳建议
- 按 `Esc` 键取消建议

#### 2. 手动触发补全

**快捷键：** `Ctrl+Shift+Space` (Mac: `Cmd+Shift+Space`)

手动触发后会显示补全预览，支持逐行采纳：

**快捷键操作：**
- `Tab`: 采纳当前行并显示下一行
- `Shift+Tab`: 采纳所有剩余行
- `Esc`: 取消补全

## 提示词优化

后端已优化补全提示词，包括：

### 智能上下文分析
- 自动检测是否在函数/类定义中
- 识别循环体和条件语句
- 根据上下文提供针对性提示

### 多语言支持
支持的语言包括：
- Python, JavaScript, TypeScript
- Java, C++, C, Go, Rust
- HTML, CSS, PHP, Ruby
- Swift, Kotlin

### 代码质量保证
- 自动过滤 markdown 标记
- 验证 Python 代码语法（使用 ast.parse）
- 遵循语言最佳实践

## 配置选项

在 VS Code 设置中可以配置：

```json
{
  "ollamaAssistant.enableAutoComplete": true,     // 启用自动补全
  "ollamaAssistant.completionDelay": 500,         // 触发延迟（毫秒）
  "ollamaAssistant.selectedModel": "qwen2.5-coder:7b",  // 选择的模型
  "ollamaAssistant.ollamaUrl": "http://localhost:11434",  // Ollama 服务地址
  "ollamaAssistant.backendUrl": "http://localhost:8000"// 后端服务地址
}
```

## 快速开始

### 1. 启动后端服务
```bash
cd backend
python main.py
```

### 2. 配置 Ollama 服务
- 打开命令面板（Ctrl+Shift+P）
- 运行 `Ollama: 设置服务地址`
- 输入 Ollama 服务地址（默认: http://localhost:11434）

### 3. 选择模型
- 打开命令面板
- 运行 `Ollama: 选择模型`
- 从列表中选择一个模型（推荐: qwen2.5-coder）

### 4. 开始使用
- 在任何代码文件中开始输入
- 等待自动补全建议出现
- 或按 `Ctrl+Shift+Space` 手动触发

## 补全提示词示例

当您输入 Python 函数时：

```python
def calculate_sum(numbers):
    total = 0
```

系统会发送如下提示：

```
You are an expert Python programmer. Complete the following code naturally and correctly.

## Instructions:
- Continue from where the code ends
- Write only the code continuation, no explanations or comments
- Maintain consistent indentation and code style
- Follow Python best practices and conventions
- DO NOT repeat the existing code
- DO NOT add markdown code blocks or backticks
- Stop when the logical completion is done

## Context:
```python
def calculate_sum(numbers):
    total = 0
# Continue implementing the function/method
```

## Completion:
```

##注意事项

1. **模型选择**: 建议使用专门的代码模型如 `qwen2.5-coder`、`codellama` 等
2. **性能**: 首次请求可能较慢，后续会更快
3. **网络**: 确保能够访问 Ollama 服务
4. **语法验证**: Python 代码会自动验证语法，其他语言暂不验证

## 故障排除

### 补全没有反应
1. 检查后端服务是否正在运行
2. 确认已选择模型
3. 检查 `enableAutoComplete` 配置是否为 true
4. 查看 VS Code 输出面板的错误信息

### 补全质量不佳
1. 尝试使用更好的代码模型
2. 提供更多的代码上下文
3. 调整 `completionDelay` 减少频繁请求

### 快捷键冲突
在 VS Code 键盘快捷方式设置中修改：
- 搜索 `ollama-assistant`
- 自定义快捷键绑定
