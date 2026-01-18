"""
数据模型定义
定义 API 请求和响应的数据结构
"""

from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field


class ChatMessage(BaseModel):
    """聊天消息模型"""
    role: str = Field(..., description="消息角色: user/assistant/system")
    content: str = Field(..., description="消息内容")


class ChatRequest(BaseModel):
    """聊天请求模型"""
    messages: List[ChatMessage] = Field(..., description="消息历史")
    model: str = Field(..., description="模型名称")
    stream: bool = Field(default=True, description="是否流式输出")


class ChatResponse(BaseModel):
    """聊天响应模型"""
    content: str = Field(..., description="响应内容")
    model: str = Field(default="", description="使用的模型")
    done: bool = Field(default=False, description="是否完成")


class CompleteRequest(BaseModel):
    """代码补全请求模型"""
    code: str = Field(..., description="当前代码上下文")
    language: str = Field(default="python", description="编程语言")
    model: str = Field(..., description="模型名称")
    cursor_position: Optional[Dict[str, int]] = Field(
        default=None, 
        description="光标位置 {line: int, character: int}"
    )
    max_lines: int = Field(default=10, description="最大补全行数")


class CompleteLine(BaseModel):
    """单行补全结果"""
    line_number: int = Field(..., description="行号")
    content: str = Field(..., description="补全内容")
    is_valid: bool = Field(default=True, description="语法是否有效")


class CompleteResponse(BaseModel):
    """代码补全响应模型"""
    completions: List[CompleteLine] = Field(default=[], description="补全结果列表")
    full_completion: str = Field(default="", description="完整补全文本")
    is_valid: bool = Field(default=True, description="整体语法是否有效")
    error_message: Optional[str] = Field(default=None, description="错误信息")


class ModelInfo(BaseModel):
    """模型信息"""
    name: str = Field(..., description="模型名称")
    modified_at: Optional[str] = Field(default=None, description="修改时间")
    size: Optional[int] = Field(default=None, description="模型大小")


class ModelsResponse(BaseModel):
    """模型列表响应"""
    models: List[ModelInfo] = Field(default=[], description="模型列表")


class ModelListResponse(BaseModel):
    """模型列表响应（带选中模型）"""
    models: List[ModelInfo] = Field(default=[], description="模型列表")
    selected_model: Optional[str] = Field(default=None, description="当前选中的模型")


class ConfigModel(BaseModel):
    """配置模型"""
    ollama_url: str = Field(
        default="http://localhost:11434", 
        description="Ollama 服务地址"
    )
    selected_model: Optional[str] = Field(
        default=None, 
        description="当前选择的模型"
    )
    backend_url: str = Field(
        default="http://localhost:8000",
        description="后端服务地址"
    )


class ConfigResponse(BaseModel):
    """配置响应"""
    config: Dict[str, Any] = Field(default={}, description="配置内容")


class ConfigUpdateRequest(BaseModel):
    """配置更新请求"""
    ollama_url: Optional[str] = Field(default=None, description="Ollama 服务地址")
    selected_model: Optional[str] = Field(default=None, description="选择的模型")
    backend_url: Optional[str] = Field(default=None, description="后端服务地址")


class ValidateUrlRequest(BaseModel):
    """验证 URL 请求"""
    url: str = Field(..., description="要验证的 Ollama URL")


class ValidateUrlResponse(BaseModel):
    """验证 URL 响应"""
    is_valid: bool = Field(..., description="URL 是否有效")
    message: str = Field(default="", description="验证消息")
    models: List[str] = Field(default=[], description="可用模型列表")
