"""
聊天路由模块
处理 AI 聊天相关的 API 请求
"""

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
import json
import asyncio
from typing import AsyncGenerator

# 使用绝对导入
from models.schemas import ChatRequest, ChatResponse
from services.ollama_service import OllamaService
from services.config_service import ConfigService

router = APIRouter(prefix="/api/chat", tags=["chat"])

# 服务实例
ollama_service = OllamaService()
config_service = ConfigService()


@router.post("")
async def chat(request: ChatRequest):
    """
    聊天接口
    支持流式和非流式两种模式
    """
    # 获取配置
    config = config_service.get_config()
    
    # 使用请求中的模型或配置中的默认模型
    model = request.model or config.get("selected_model")
    if not model:
        raise HTTPException(status_code=400, detail="未选择模型，请先选择一个模型")
    
    # 更新 Ollama 服务的 URL
    ollama_url = config.get("ollama_url", "http://localhost:11434")
    ollama_service.set_base_url(ollama_url)
    
    if request.stream:
        # 流式响应
        return StreamingResponse(
            stream_chat(request.messages, model),
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no"
            }
        )
    else:
        # 非流式响应
        try:
            response = await ollama_service.chat(
                messages=[msg.dict() for msg in request.messages],
                model=model,
                stream=False
            )
            return ChatResponse(
                content=response.get("message", {}).get("content", ""),
                model=model,
                done=True
            )
        except Exception as e:
            raise HTTPException(status_code=500, detail=str(e))


async def stream_chat(messages: list, model: str) -> AsyncGenerator[str, None]:
    """
    流式聊天生成器
    """
    try:
        async for chunk in ollama_service.chat_stream(
            messages=[msg.dict() for msg in messages],
            model=model
        ):
            # 发送 SSE 格式的数据
            data = {
                "content": chunk.get("message", {}).get("content", ""),
                "done": chunk.get("done", False)
            }
            yield f"data: {json.dumps(data, ensure_ascii=False)}\n\n"
            
            if chunk.get("done"):
                break
                
    except Exception as e:
        error_data = {"error": str(e), "done": True}
        yield f"data: {json.dumps(error_data, ensure_ascii=False)}\n\n"
