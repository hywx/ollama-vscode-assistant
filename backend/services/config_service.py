"""
配置服务模块
处理配置的读取和保存
"""

import json
import os
from typing import Dict, Any, Optional
from pathlib import Path


class ConfigService:
    """配置服务类"""
    
    def __init__(self, config_file: str = None):
        if config_file is None:
            # 默认配置文件路径
            self.config_file = Path(__file__).parent.parent / "config.json"
        else:
            self.config_file = Path(config_file)
        
        # 默认配置
        self.default_config = {
            "ollama_url": "http://localhost:11434",
            "selected_model": None,
            "backend_url": "http://localhost:8000"
        }
        
        # 加载配置
        self._config = self._load_config()
    
    def _load_config(self) -> Dict[str, Any]:
        """从文件加载配置"""
        if self.config_file.exists():
            try:
                with open(self.config_file, 'r', encoding='utf-8') as f:
                    config = json.load(f)
                    # 合并默认配置
                    return {**self.default_config, **config}
            except (json.JSONDecodeError, IOError):
                pass
        return self.default_config.copy()
    
    def _save_config(self) -> None:
        """保存配置到文件"""
        try:
            with open(self.config_file, 'w', encoding='utf-8') as f:
                json.dump(self._config, f, indent=2, ensure_ascii=False)
        except IOError as e:
            print(f"保存配置失败: {e}")
    
    def get_config(self) -> Dict[str, Any]:
        """获取当前配置"""
        return self._config.copy()
    
    def update_config(self, updates: Dict[str, Any]) -> Dict[str, Any]:
        """
        更新配置
        Args:
            updates: 要更新的配置项
            
        Returns:
            更新后的完整配置
        """
        self._config.update(updates)
        self._save_config()
        return self._config.copy()
    
    def get_value(self, key: str, default: Any = None) -> Any:
        """获取单个配置值"""
        return self._config.get(key, default)
    
    def set_value(self, key: str, value: Any) -> None:
        """设置单个配置值"""
        self._config[key] = value
        self._save_config()
    
    def reset_config(self) -> Dict[str, Any]:
        """重置配置为默认值"""
        self._config = self.default_config.copy()
        self._save_config()
        return self._config.copy()
    
    def get_ollama_url(self) -> str:
        """获取 Ollama 服务地址"""
        return self._config.get("ollama_url", "http://localhost:11434")
    
    def set_ollama_url(self, url: str) -> None:
        """设置 Ollama 服务地址"""
        self._config["ollama_url"] = url
        self._save_config()
    
    def get_selected_model(self) -> Optional[str]:
        """获取当前选择的模型"""
        return self._config.get("selected_model")
    
    def set_selected_model(self, model: str) -> None:
        """设置当前选择的模型"""
        self._config["selected_model"] = model
        self._save_config()
