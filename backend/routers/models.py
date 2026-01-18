"""
模型路由模块
处理模型相关的 API 请求
"""

from fastapi import APIRouter, HTTPException

# 使用绝对导入
from models.schemas import ModelInfo, ModelListResponse
from services.ollama_service import OllamaService
from services.config_service import ConfigService

router = APIRouter(prefix="/api/models", tags=["models"])

# 服务实例
ollama_service = OllamaService()
config_service = ConfigService()


@router.get("", response_model=ModelListResponse)
async def get_models():
    """
    获取可用模型列表
    """
    # 获取配置
    config = config_service.get_config()
    ollama_url = config.get("ollama_url", "http://localhost:11434")
    ollama_service.set_base_url(ollama_url)
    
    try:
        models = await ollama_service.get_models()
        model_list = [
            ModelInfo(
                name=model.get("name", ""),
                modified_at=model.get("modified_at"),
                size=model.get("size")
            )
            for model in models
        ]
        return ModelListResponse(
            models=model_list,
            selected_model=config.get("selected_model")
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/select/{model_name}")
async def select_model(model_name: str):
    """
    选择要使用的模型
    """
    try:
        # 验证模型是否存在
        config = config_service.get_config()
        ollama_url = config.get("ollama_url", "http://localhost:11434")
        ollama_service.set_base_url(ollama_url)
        
        models = await ollama_service.get_models()
        model_names = [m.get("name", "") for m in models]
        
        if model_name not in model_names:
            raise HTTPException(status_code=404, detail=f"模型 {model_name} 不存在")
        
        # 更新配置
        config_service.update_config({"selected_model": model_name})
        
        return {"message": f"已选择模型: {model_name}", "model": model_name}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/current")
async def get_current_model():
    """
    获取当前选择的模型
    """
    config = config_service.get_config()
    selected_model = config.get("selected_model")
    
    if not selected_model:
        return {"model": None, "message": "未选择模型"}
    
    return {"model": selected_model}
