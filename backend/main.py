"""
Ollama VS Code Assistant 后端服务
FastAPI 应用入口
"""

import sys
import os

# 将当前目录添加到 Python 路径
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

from routers import chat_router, complete_router, models_router, config_router

# 创建 FastAPI 应用
app = FastAPI(
    title="Ollama VS Code Assistant API",
    description="VS Code 插件后端服务，提供 AI 聊天和代码补全功能",
    version="1.0.0"
)

# 配置 CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # 允许所有来源
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 注册路由
app.include_router(chat_router)
app.include_router(complete_router)
app.include_router(models_router)
app.include_router(config_router)


@app.get("/")
async def root():
    """根路径"""
    return {
        "message": "Ollama VS Code Assistant API",
        "version": "1.0.0",
        "docs": "/docs"
    }


@app.get("/health")
async def health_check():
    """健康检查接口"""
    return {"status": "healthy"}


if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True
    )
