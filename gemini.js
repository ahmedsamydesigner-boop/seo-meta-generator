/* Small Gemini client. No SDK, no build step: one fetch to the REST endpoint.
   The API key is passed in by the page (kept in localStorage) and never leaves the browser. */

const Gemini = (function () {
  'use strict';

  const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';
  const MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-helium'];
  const DEFAULT_MODEL = 'gemini-3.8-flash';

  function apiError(status, json, raw) {
    const info = (json && json.error) || {};
    const reason = ((info.details || []).find((d) => d && d.reason) || {}).reason || '';
    let code = 'api';
    if (status === 400 && /API_KEY_INVALID|API key not valid/i.test(info.message || raw || '')) code = 'bad-key';
    else if (status === 400 && reason === 'API_KEY_INVALID') code = 'bad-key';
    else if (status === 401 || status === 403) code = 'forbidden';
    else if (status === 404) code = 'no-model';
    else if (status === 429) code = 'rate';
    else if (status >= 500) code = 'server';
    const error = new Error(info.message || ('HTTP ' + status));
    error.code = code;
    error.status = status;
    return error;
  }

  async function generate(options) {
    const key = (options.key || '').trim();
    if (!key) {
      const error = new Error('missing key');
      error.code = 'no-key';
      throw error;
    }
    const model = options.model || DEFAULT_MODEL;
    const parts = [{ text: options.prompt }];
    if (options.image && options.image.base64) {
      parts.push({ inlineData: { mimeType: options.image.mimeType || 'image/jpeg', data: options.image.base64 } });
    }
    const body = {
      contents: [{ role: 'user', parts: parts }],
      generationConfig: {
        temperature: typeof options.temperature === 'number' ? options.temperature : 0.7,
        maxOutputTokens: options.maxTokens || 2048
      }
    };

    let response;
    try {
      response = await fetch(ENDPOINT + '/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(key), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
    } catch (networkError) {
      const error = new Error('network');
      error.code = 'network';
      throw error;
    }

    const raw = await response.text();
    let json = null;
    try { json = JSON.parse(raw); } catch (_) { /* keep null */ }
    if (!response.ok) throw apiError(response.status, json, raw);

    const candidate = (json && json.candidates && json.candidates[0]) || null;
    const text = ((candidate && candidate.content && candidate.content.parts) || [])
      .filter((part) => part && !part.thought && typeof part.text === 'string')
      .map((part) => part.text)
      .join('')
      .trim();
    if (!text) {
      const error = new Error('empty response');
      error.code = 'empty';
      throw error;
    }
    return text;
  }

  /** Model replies sometimes come wrapped in fences or with a sentence before the JSON. */
  function parseJson(text) {
    if (!text) return null;
    let value = String(text).trim();
    value = value.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
    try { return JSON.parse(value); } catch (_) { /* look for the first object */ }
    const start = value.indexOf('{');
    if (start === -1) return null;
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < value.length; i += 1) {
      const ch = value[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') inString = true;
      else if (ch === '{') depth += 1;
      else if (ch === '}') {
        depth -= 1;
        if (depth === 0) {
          try { return JSON.parse(value.slice(start, i + 1)); } catch (_) { return null; }
        }
      }
    }
    return null;
  }

  return { generate: generate, parseJson: parseJson, MODELS: MODELS, DEFAULT_MODEL: DEFAULT_MODEL };
})();
