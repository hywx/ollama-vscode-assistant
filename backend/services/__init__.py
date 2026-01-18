"""
服务模块
导出所有服务
"""

from services.ollama_service import OllamaService
from services.config_service import ConfigService

__all__ = ["OllamaService", "ConfigService"]
