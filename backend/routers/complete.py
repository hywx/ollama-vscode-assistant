"""
代码补全路由模块
处理代码补全相关的 API 请求
"""

from fastapi import APIRouter, HTTPException
import ast
from typing import List

# 使用绝对导入
from models.schemas import CompleteRequest, CompleteResponse, CompleteLine
from services.ollama_service import OllamaService
from services.config_service import ConfigService

router = APIRouter(prefix="/api/complete", tags=["complete"])

# 服务实例
ollama_service = OllamaService()
config_service = ConfigService()


def validate_python_syntax(code: str) -> bool:
    """
    验证 Python 代码语法
    使用 ast.parse 进行语法检查
    """
    try:
        ast.parse(code)
        return True
    except SyntaxError:
        return False


def validate_code_syntax(code: str, language: str) -> bool:
    """
    验证代码语法
    目前主要支持 Python，其他语言返回 True
    """
    if language.lower() in ["python", "py"]:
        return validate_python_syntax(code)
    # 其他语言暂时不做语法检查
    return True


def split_completion_lines(completion: str, original_code: str, language: str) -> List[CompleteLine]:
    """
    将补全结果按行分割，并验证每行的语法
    """
    lines = completion.split('\n')
    result = []
    
    for i, line in enumerate(lines):
        # 构建包含该行的完整代码用于语法检查
        test_code = original_code + '\n'.join(lines[:i+1])
        is_valid = validate_code_syntax(test_code, language)
        
        result.append(CompleteLine(
            line_number=i,
            content=line,
            is_valid=is_valid
        ))
    
    return result


@router.post("", response_model=CompleteResponse)
async def complete(request: CompleteRequest):
    """
    代码补全接口
    接收代码上下文，返回补全建议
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
    
    try:
        # 构建补全提示
        prompt = build_completion_prompt(request.code, request.language, request.cursor_position)
        
        # 调用 Ollama 生成补全
        response = await ollama_service.generate(
            prompt=prompt,
            model=model,
            options={
                "num_predict": request.max_lines * 50 if request.max_lines else 500,  # 估算 token 数
                "temperature": 0.2,  # 低温度以获得更确定的补全
                "stop": ["\n\n\n", "```", "##"]  # 停止标记
            }
        )
        
        completion_text = response.get("response", "").strip()
        
        # 清理补全结果
        completion_text = clean_completion(completion_text, request.language)
        
        # 限制行数
        if request.max_lines:
            lines = completion_text.split('\n')[:request.max_lines]
            completion_text = '\n'.join(lines)
        
        # 分割并验证每行
        completion_lines = split_completion_lines(
            completion_text, 
            request.code, 
            request.language
        )
        
        # 验证完整补全的语法
        full_code = request.code + completion_text
        is_valid = validate_code_syntax(full_code, request.language)
        
        return CompleteResponse(
            completions=completion_lines,
            full_completion=completion_text,
            is_valid=is_valid,
            error_message=None if is_valid else "补全代码可能存在语法错误"
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def build_completion_prompt(code: str, language: str, cursor_position: dict = None) -> str:
    """
    构建补全提示词
    根据不同语言和上下文构建更精确的提示
    """
    language_hints = {
        "python": "Python",
        "javascript": "JavaScript",
        "typescript": "TypeScript",
        "java": "Java",
        "cpp": "C++",
        "c": "C",
        "go": "Go",
        "rust": "Rust",
        "html": "HTML",
        "css": "CSS",
        "php": "PHP",
        "ruby": "Ruby",
        "swift": "Swift",
        "kotlin": "Kotlin",
    }
    
    lang_name = language_hints.get(language.lower(), language)
    
    # 分析代码上下文
    lines = code.strip().split('\n')
    last_line = lines[-1] if lines else ""
    
    # 检测是否在函数/类定义中
    in_function = any(keyword in code for keyword in ['def ', 'function ', 'func ', 'class ', 'interface '])
    in_loop = any(keyword in last_line for keyword in ['for ', 'while ', 'foreach '])
    in_condition = any(keyword in last_line for keyword in ['if ', 'elif ', 'else if ', 'switch '])
    
    # 构建更详细的提示词
    prompt = f"""You are an expert {lang_name} programmer. Complete the following code naturally and correctly.

## 指令：
- 
- 从代码结束的地方继续
- 只写代码的延续，不要解释或注释
- 保持一致的缩进和代码风格
- 遵循{lang_name}的最佳实践和约定
- 不要重复{lines}现有代码进行输出
- 不要添加Markdown代码块或反引号
- 在逻辑完成时停止

## Context:
```{language}
{code}"""

    # 添加上下文提示
    if in_function:
        prompt += "\n# Continue implementing the function/method"
    elif in_loop:
        prompt += "\n# Complete the loop body"
    elif in_condition:
        prompt += "\n# Complete the conditional block"
    
    prompt += "\n```\n\n## Completion:\n"
    
    return prompt


def clean_completion(completion: str, language: str) -> str:
    """
    清理补全结果
    移除不需要的标记和格式
    """
    # 移除可能的代码块标记
    if completion.startswith("```"):
        lines = completion.split('\n')
        # 移除开头的 ```language
        if lines:
            lines = lines[1:]
        # 移除结尾的 ```
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        completion = '\n'.join(lines)
    
    # 移除结尾的 ```
    if completion.endswith("```"):
        completion = completion[:-3]
    
    # 移除可能的说明文字
    if "## " in completion:
        completion = completion.split("## ")[0]
    
    return completion.strip()
