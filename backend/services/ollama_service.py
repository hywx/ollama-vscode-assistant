"""
Ollama 服务模块
处理与 Ollama API 的通信
"""

import httpx
from typing import List, Dict, Any, AsyncGenerator
import json

# 使用绝对导入
from models.schemas import ChatMessage


class OllamaService:
    """Ollama API 服务类"""
    
    def __init__(self, base_url: str = "http://localhost:11434"):
        self.base_url = base_url
        self.timeout = httpx.Timeout(60.0, connect=10.0)
    
    def set_base_url(self, url: str):
        """设置 Ollama 服务地址"""
        self.base_url = url.rstrip('/')
    
    async def get_models(self) -> List[Dict[str, Any]]:
        """
        获取可用模型列表
        调用 Ollama 的 /api/tags 接口
        """
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            response = await client.get(f"{self.base_url}/api/tags")
            response.raise_for_status()
            data = response.json()
            return data.get("models", [])
    
    async def chat(
        self, 
        messages: List[Dict[str, str]], 
        model: str,
        stream: bool = False
    ) -> Dict[str, Any]:
        """
        发送聊天请求（非流式）
        """
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            response = await client.post(
                f"{self.base_url}/api/chat",
                json={
                    "model": model,
                    "messages": messages,
                    "stream": False
                }
            )
            response.raise_for_status()
            return response.json()
    
    async def chat_stream(
        self, 
        messages: List[Dict[str, str]], 
        model: str
    ) -> AsyncGenerator[Dict[str, Any], None]:
        """
        发送聊天请求（流式）
        """
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            async with client.stream(
                "POST",
                f"{self.base_url}/api/chat",
                json={
                    "model": model,
                    "messages": messages,
                    "stream": True
                }
            ) as response:
                response.raise_for_status()
                async for line in response.aiter_lines():
                    if line:
                        try:
                            data = json.loads(line)
                            yield data
                            if data.get("done"):
                                break
                        except json.JSONDecodeError:
                            continue
    
    async def generate(
        self, 
        prompt: str, 
        model: str,
        options: Dict[str, Any] = None
    ) -> Dict[str, Any]:
        """
        生成文本（用于代码补全）
        """
        request_data = {
            "model": model,
            "prompt": prompt,
            "stream": False
        }
        
        if options:
            request_data["options"] = options
        
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            response = await client.post(
                f"{self.base_url}/api/generate",
                json=request_data
            )
            response.raise_for_status()
            return response.json()
    
    async def generate_stream(
        self, 
        prompt: str, 
        model: str,
        options: Dict[str, Any] = None
    ) -> AsyncGenerator[Dict[str, Any], None]:
        """
        流式生成文本
        """
        request_data = {
            "model": model,
            "prompt": prompt,
            "stream": True
        }
        
        if options:
            request_data["options"] = options
        
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            async with client.stream(
                "POST",
                f"{self.base_url}/api/generate",
                json=request_data
            ) as response:
                response.raise_for_status()
                async for line in response.aiter_lines():
                    if line:
                        try:
                            data = json.loads(line)
                            yield data
                            if data.get("done"):
                                break
                        except json.JSONDecodeError:
                            continue
    
    async def check_connection(self) -> bool:
        """
        检查与 Ollama 服务的连接
        """
        try:
            async with httpx.AsyncClient(timeout=httpx.Timeout(5.0)) as client:
                response = await client.get(f"{self.base_url}/api/tags")
                return response.status_code == 200
        except Exception:
            return False
