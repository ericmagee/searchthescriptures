export type ProviderFamily = 'openai' | 'grok' | 'qwen' | 'openrouter' | 'gemini' | 'anthropic';

export interface StructuredSchemaSpec {
  name: string;
  schema: Record<string, unknown>;
  strict?: boolean;
}

export interface ProviderStructuredConfig {
  family: ProviderFamily;
  response_format?: {
    type: 'json_schema';
    json_schema: {
      name: string;
      strict: boolean;
      schema: Record<string, unknown>;
    };
  };
  generationConfig?: {
    responseMimeType: 'application/json';
    responseSchema: Record<string, unknown>;
  };
  tools?: Array<{
    name: string;
    description: string;
    input_schema: Record<string, unknown>;
  }>;
  tool_choice?: {
    type: 'tool';
    name: string;
  };
}

// Strip JSON Schema keywords unsupported by Gemini responseSchema (e.g. additionalProperties).
export function sanitizeForGeminiSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(sanitizeForGeminiSchema);
  if (!node || typeof node !== 'object') return node;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    if (k === 'additionalProperties') continue;
    out[k] = sanitizeForGeminiSchema(v);
  }
  return out;
}

// Recursive compliance auditor for OpenAI strict:true and Gemini responseSchema contracts.
export function auditStrictProviderSchema(
  schema: Record<string, unknown>,
  target: 'openai_strict' | 'gemini',
  path = '$',
): string[] {
  const issues: string[] = [];
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) {
    return [`${path}: schema node must be an object`];
  }
  if (target === 'gemini' && 'additionalProperties' in schema) {
    issues.push(`${path}: Gemini responseSchema forbids additionalProperties`);
  }
  if (schema.type === 'object') {
    if (target === 'openai_strict' && schema.additionalProperties !== false) {
      issues.push(`${path}: OpenAI strict requires additionalProperties: false`);
    }
    const props = schema.properties as Record<string, unknown> | undefined;
    if (!props || typeof props !== 'object' || Object.keys(props).length === 0) {
      issues.push(`${path}: object schema must declare non-empty properties`);
    } else {
      const propKeys = Object.keys(props);
      const req = Array.isArray(schema.required) ? schema.required.map(String) : [];
      if (target === 'openai_strict') {
        for (const k of propKeys) {
          if (!req.includes(k)) issues.push(`${path}: OpenAI strict requires "${k}" in required[]`);
        }
      }
      for (const k of propKeys) {
        issues.push(...auditStrictProviderSchema(props[k] as Record<string, unknown>, target, `${path}.${k}`));
      }
    }
  } else if (schema.type === 'array') {
    if (!schema.items || typeof schema.items !== 'object') {
      issues.push(`${path}: array schema must declare items`);
    } else {
      issues.push(...auditStrictProviderSchema(schema.items as Record<string, unknown>, target, `${path}[]`));
    }
  }
  return issues;
}

export function buildProviderStructuredConfig(
  family: ProviderFamily,
  spec: StructuredSchemaSpec,
): ProviderStructuredConfig {
  const strict = spec.strict !== false;
  if (family === 'gemini') {
    return {
      family,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: sanitizeForGeminiSchema(spec.schema) as Record<string, unknown>,
      },
    };
  }
  if (family === 'anthropic') {
    return {
      family,
      tools: [
        {
          name: spec.name,
          description: `Return structured ${spec.name} payload matching the schema.`,
          input_schema: spec.schema,
        },
      ],
      tool_choice: {
        type: 'tool',
        name: spec.name,
      },
    };
  }
  return {
    family,
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: spec.name,
        strict,
        schema: spec.schema,
      },
    },
  };
}

// Normalize provider response (OpenAI/Grok/Qwen/OpenRouter JSON string, Gemini text, or Anthropic tool_use.input).
export function extractStructuredPayload(providerResponse: unknown): { ok: boolean; payload?: unknown; error?: string } {
  if (!providerResponse || typeof providerResponse !== 'object') {
    return { ok: false, error: 'empty provider response' };
  }
  const r = providerResponse as Record<string, unknown>;

  if (Array.isArray(r.content)) {
    const tu = r.content.find(
      b => b && typeof b === 'object' && (b as Record<string, unknown>).type === 'tool_use',
    ) as Record<string, unknown> | undefined;
    if (tu && tu.input && typeof tu.input === 'object') {
      return { ok: true, payload: tu.input };
    }
  }

  if (Array.isArray(r.choices) && r.choices[0] && typeof r.choices[0] === 'object') {
    const msg = (r.choices[0] as Record<string, unknown>).message as Record<string, unknown> | undefined;
    if (msg && typeof msg.content === 'string') {
      try {
        return { ok: true, payload: JSON.parse(msg.content) };
      } catch (e) {
        return { ok: false, error: `invalid JSON in choices[0].message.content: ${String(e)}` };
      }
    }
  }

  if (Array.isArray(r.candidates) && r.candidates[0] && typeof r.candidates[0] === 'object') {
    const content = (r.candidates[0] as Record<string, unknown>).content as Record<string, unknown> | undefined;
    const parts = content && Array.isArray(content.parts) ? content.parts : [];
    const txt = parts.map(p => (p && typeof p === 'object' ? String((p as Record<string, unknown>).text || '') : '')).join('');
    if (txt.trim()) {
      try {
        return { ok: true, payload: JSON.parse(txt) };
      } catch (e) {
        return { ok: false, error: `invalid JSON in Gemini candidates text: ${String(e)}` };
      }
    }
  }

  return { ok: false, error: 'no structured JSON payload found in provider response' };
}
