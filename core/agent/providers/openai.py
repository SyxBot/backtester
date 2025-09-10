"""Minimal OpenAI provider for orchestration."""

import json
import urllib.request
import urllib.parse
import urllib.error
import os
from typing import Optional

class OpenAIProvider:
    """Minimal OpenAI client using stdlib only."""
    
    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or os.getenv('OPENAI_API_KEY')
        self.base_url = 'https://api.openai.com/v1/chat/completions'
        self.model = 'gpt-4o-mini'
        self.temperature = 0.2
        self.max_tokens = 256
        self.max_retries = 1
    
    def complete(self, prompt: str, system: Optional[str] = None) -> str:
        """Complete a prompt with optional system message."""
        if not self.api_key:
            raise ValueError("OpenAI API key not provided")
        
        messages = []
        if system:
            messages.append({"role": "system", "content": system})
        messages.append({"role": "user", "content": prompt})
        
        payload = {
            "model": self.model,
            "messages": messages,
            "temperature": self.temperature,
            "max_tokens": self.max_tokens
        }
        
        for attempt in range(self.max_retries + 1):
            try:
                return self._make_request(payload)
            except Exception as e:
                if attempt == self.max_retries:
                    raise e
                continue
        
        raise Exception("Max retries exceeded")
    
    def _make_request(self, payload: dict) -> str:
        """Make HTTP request to OpenAI API."""
        data = json.dumps(payload).encode('utf-8')
        
        req = urllib.request.Request(
            self.base_url,
            data=data,
            headers={
                'Authorization': f'Bearer {self.api_key}',
                'Content-Type': 'application/json'
            }
        )
        
        try:
            with urllib.request.urlopen(req, timeout=30) as response:
                result = json.loads(response.read().decode('utf-8'))
                return result['choices'][0]['message']['content']
        except urllib.error.HTTPError as e:
            error_body = e.read().decode('utf-8')
            raise Exception(f"OpenAI API error: {e.code} - {error_body}")
        except Exception as e:
            raise Exception(f"Request failed: {str(e)}")

# Global provider instance
provider = OpenAIProvider()