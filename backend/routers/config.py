"""
配置路由模块
处理配置相关的 API 请求
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional

# 使用绝对导入
from models.schemas import ConfigResponse, ConfigUpdateRequest, ValidateUrlRequest, ValidateUrlResponse
from services.ollama_service import OllamaService
from services.config_service import ConfigService

router = APIRouter(prefix="/api/config", tags=["config"])

# 服务实例
ollama_service = OllamaService()
config_service = ConfigService()


@router.get("", response_model=ConfigResponse)
async def get_config():
    """
    获取当前配置
    """
    config = config_service.get_config()
    return ConfigResponse(config=config)


@router.post("", response_model=ConfigResponse)
async def update_config(request: ConfigUpdateRequest):
    """
    更新配置
    """
    try:
        update_data = {}
        
        if request.ollama_url is not None:
            update_data["ollama_url"] = request.ollama_url
        
        if request.selected_model is not None:
            update_data["selected_model"] = request.selected_model
        
        if request.backend_url is not None:
            update_data["backend_url"] = request.backend_url
        
        config = config_service.update_config(update_data)
        return ConfigResponse(config=config)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/validate", response_model=ValidateUrlResponse)
async def validate_ollama_url(request: ValidateUrlRequest):
    """
    验证 Ollama 服务地址
    尝试连接并获取模型列表
    """
    try:
        ollama_service.set_base_url(request.url)
        
        # 尝试获取模型列表来验证连接
        models = await ollama_service.get_models()
        model_names = [m.get("name", "") for m in models]
        
        return ValidateUrlResponse(
            is_valid=True,
            message=f"连接成功，发现 {len(model_names)} 个模型",
            models=model_names
        )
    except Exception as e:
        return ValidateUrlResponse(
            is_valid=False,
            message=f"连接失败: {str(e)}",
            models=[]
        )


@router.delete("")
async def reset_config():
    """
    重置配置为默认值
    """
    try:
        config = config_service.reset_config()
        return {"message": "配置已重置", "config": config}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
