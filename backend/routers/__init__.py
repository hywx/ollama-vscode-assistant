"""
路由模块
导出所有路由
"""

from routers.chat import router as chat_router
from routers.complete import router as complete_router
from routers.models import router as models_router
from routers.config import router as config_router

__all__ = ["chat_router", "complete_router", "models_router", "config_router"]
