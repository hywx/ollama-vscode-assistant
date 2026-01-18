# Ollama VS Code Assistant

一个集成 Ollama 的 VS Code 插件，提供 AI 聊天和代码补全功能。

## 项目结构

```
ollama-vscode-assistant/
├── extension/                 # VS Code 插件前端
│   ├── src/
│   │   ├── extension.ts       # 插件入口
│   │   ├── commands/          # 命令处理
│   │   │   ├── setServerUrl.ts
│   │   │   ├── selectModel.ts
│   │   │   └── openChat.ts
│   │   ├── providers/         # 补全提供者
│   │   │   └── CompletionProvider.ts
│   │   ├── views/             # Webview 面板
│   │   │   └── ChatViewProvider.ts
│   │   └── utils/             # 工具函数
│   │       └── api.ts
│   ├── package.json
│   ├── tsconfig.json
│   └── webpack.config.js
├── backend/                   # Python 后端
│   ├── main.py               # FastAPI 入口
│   ├── routers/              # 路由模块
│   │   ├── chat.py
│   │   ├── complete.py
│   │   ├── models.py
│   │   └── config.py
│   ├── services/             # 服务层
│   │   ├── ollama_service.py
│   │   └── config_service.py
│   ├── models/               # 数据模型
│   │   └── schemas.py
│   └── requirements.txt
└── README.md
```

## 功能特性

### 配置功能
- 设置 Ollama 服务地址（如 `http://localhost:11434`）
- 自动验证连接并通过 `/api/tags` 获取模型列表
- 支持选择要使用的模型

### 聊天功能
- AI 聊天面板，支持流式输出
- 支持停止生成
- 清空聊天历史

### 代码补全功能
- 监听编辑器输入事件
- 将上下文发送到后端进行补全
- 使用 `ast.parse` 校验 Python 代码语法
- 补全结果按行返回，支持逐行或全部采纳

## 安装与运行

### 后端

1. 进入后端目录：
```bash
cd ollama-vscode-assistant/backend
```

2. 安装依赖：
```bash
pip install -r requirements.txt
```

3. 启动服务：
```bash
python main.py
```

后端默认运行在 `http://localhost:8000`

### 前端插件

1. 进入插件目录：
```bash
cd ollama-vscode-assistant/extension
```

2. 安装依赖：
```bash
npm install
```

3. 编译插件：
```bash
npm run compile
```

4. 在 VS Code 中按 F5 启动调试，或者打包安装：
```bash
npx vsce package
```

## 命令

| 命令 | 描述 | 快捷键 |
|------|------|--------|
| `Ollama: 设置服务地址` | 配置 Ollama 服务地址 | - |
| `Ollama: 选择模型` | 选择要使用的模型 | - |
| `Ollama: 打开聊天窗口` | 打开 AI 聊天面板 | `Ctrl+Shift+C` |
| `Ollama: 触发代码补全` | 手动触发代码补全 | `Ctrl+Shift+Space` |

## API 接口

### POST /api/chat
聊天接口，支持流式和非流式模式。

请求体：
```json
{
  "messages": [{"role": "user", "content": "你好"}],
  "model": "llama2",
  "stream": true
}
```

### POST /api/complete
代码补全接口。

请求体：
```json
{
  "code": "def hello():\n    ",
  "language": "python",
  "model": "codellama",
  "max_lines": 10
}
```

响应：
```json
{
  "completions": [
    {"line_number": 0, "content": "print('Hello, World!')", "is_valid": true}
  ],
  "full_completion": "print('Hello, World!')",
  "is_valid": true
}
```

### GET /api/models
获取可用模型列表。

### GET /api/config
获取当前配置。

### POST /api/config
更新配置。

## 配置选项

在 VS Code 设置中可以配置以下选项：

| 选项 | 默认值 | 描述 |
|------|--------|------|
| `ollamaAssistant.backendUrl` | `http://localhost:8000` | 后端服务地址 |
| `ollamaAssistant.ollamaUrl` | `http://localhost:11434` | Ollama 服务地址 |
| `ollamaAssistant.selectedModel` | - | 当前选择的模型 |
| `ollamaAssistant.enableAutoComplete` | `true` | 启用自动代码补全 |
| `ollamaAssistant.completionDelay` | `500` | 代码补全触发延迟（毫秒） |

## 开发说明

### 后端开发

后端使用 FastAPI 框架，主要模块：

- `services/ollama_service.py`: 与 Ollama API 通信
- `services/config_service.py`: 配置管理
- `routers/`: API 路由定义

### 前端开发

前端使用 TypeScript 和 VS Code API，主要模块：

- `extension.ts`: 插件入口，注册命令和提供者
- `commands/`: 命令实现
- `views/ChatViewProvider.ts`: 聊天 Webview
- `providers/CompletionProvider.ts`: 代码补全提供者
- `utils/api.ts`: API 客户端

## 许可证

MIT License
