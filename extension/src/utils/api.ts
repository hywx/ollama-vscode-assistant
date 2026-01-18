/**
 * API 工具模块
 * 处理与后端服务的通信
 */

import axios, { AxiosInstance, AxiosResponse } from 'axios';
import * as vscode from 'vscode';

/**
 * 聊天消息接口
 */
export interface ChatMessage {
    role: 'user' | 'assistant' | 'system';
    content: string;
}

/**
 * 聊天请求接口
 */
export interface ChatRequest {
    messages: ChatMessage[];
    model: string;
    stream?: boolean;
}

/**
 * 补全请求接口
 */
export interface CompleteRequest {
    code: string;
    language: string;
    model: string;
    cursor_position?: { line: number; character: number };
    max_lines?: number;
}

/**
 * 补全行接口
 */
export interface CompleteLine {
    line_number: number;
    content: string;
    is_valid: boolean;
}

/**
 * 补全响应接口
 */
export interface CompleteResponse {
    completions: CompleteLine[];
    full_completion: string;
    is_valid: boolean;
    error_message?: string;
}

/**
 * 模型信息接口
 */
export interface ModelInfo {
    name: string;
    modified_at?: string;
    size?: number;
}

/**
 * 配置接口
 */
export interface Config {
    ollama_url: string;
    selected_model?: string;
    backend_url: string;
}

/**
 * API 客户端类
 */
export class ApiClient {
    private client: AxiosInstance;
    private baseUrl: string;

    constructor() {
        this.baseUrl = this.getBackendUrl();
        this.client = axios.create({
            baseURL: this.baseUrl,
            timeout: 60000,
            headers: {
                'Content-Type': 'application/json'
            }
        });
    }

    /**
     * 获取后端服务地址
     */
    private getBackendUrl(): string {
        const config = vscode.workspace.getConfiguration('ollamaAssistant');
        return config.get<string>('backendUrl') || 'http://localhost:8000';
    }

    /**
     * 更新基础 URL
     */
    public updateBaseUrl(): void {
        this.baseUrl = this.getBackendUrl();this.client.defaults.baseURL = this.baseUrl;
    }

    /**
     * 获取模型列表
     */
    async getModels(): Promise<ModelInfo[]> {
        try {
            const response = await this.client.get('/api/models');
            return response.data.models || [];
        } catch (error) {
            console.error('获取模型列表失败:', error);
            throw error;
        }
    }

    /**
     * 选择模型
     */
    async selectModel(modelName: string): Promise<void> {
        try {
            await this.client.post(`/api/models/select/${encodeURIComponent(modelName)}`);
        } catch (error) {
            console.error('选择模型失败:', error);
            throw error;
        }
    }

    /**
     * 获取配置
     */
    async getConfig(): Promise<Config> {
        try {
            const response = await this.client.get('/api/config');
            return response.data.config;
        } catch (error) {
            console.error('获取配置失败:', error);
            throw error;
        }
    }

    /**
     * 更新配置
     */
    async updateConfig(config: Partial<Config>): Promise<Config> {
        try {
            const response = await this.client.post('/api/config', config);
            return response.data.config;
        } catch (error) {
            console.error('更新配置失败:', error);
            throw error;
        }
    }

    /**
     * 验证 Ollama URL
     */
    async validateOllamaUrl(url: string): Promise<{ is_valid: boolean; message: string; models: string[] }> {
        try {
            const response = await this.client.post('/api/config/validate', { url });
            return response.data;
        } catch (error) {
            console.error('验证 URL 失败:', error);
            return { is_valid: false, message: '验证失败', models: [] };
        }
    }

    /**
     * 发送聊天消息（非流式）
     */
    async chat(request: ChatRequest): Promise<string> {
        try {
            const response = await this.client.post('/api/chat', {
                ...request,
                stream: false
            });
            return response.data.content;
        } catch (error) {
            console.error('聊天请求失败:', error);
            throw error;
        }
    }

    /**
     * 发送聊天消息（流式）
     * 返回一个 EventSource URL
     */
    getChatStreamUrl(): string {
        return `${this.baseUrl}/api/chat`;
    }

    /**
     * 请求代码补全
     */
    async complete(request: CompleteRequest): Promise<CompleteResponse> {
        try {
            const response = await this.client.post('/api/complete', request);
            return response.data;
        } catch (error) {
            console.error('补全请求失败:', error);
            throw error;
        }
    }

    /**
     * 健康检查
     */
    async healthCheck(): Promise<boolean> {
        try {
            const response = await this.client.get('/health');
            return response.data.status === 'healthy';
        } catch (error) {
            return false;
        }
    }
}

// 导出单例实例
export const apiClient = new ApiClient();
