import type { CenterSettingDto } from '../BLL/models/CenterSettingDto';
import { getAuthHeaders } from './authApi';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

export interface CenterSettingChange {
  settingKey: string;
  settingValue: string | null;
}

export type AiProviderKey = 'gemini' | 'huggingface' | 'openai' | 'custom';

export interface AiGradingSettingsDto {
  enabled: boolean;
  provider: AiProviderKey;
  model: string;
  baseUrl: string | null;
  hasApiKey: boolean;
  maskedApiKey: string | null;
  updatedByName: string | null;
}

export interface UpdateAiGradingSettingsPayload {
  enabled: boolean;
  provider: AiProviderKey;
  model: string;
  baseUrl: string | null;
  apiKey?: string | null;
  clearApiKey?: boolean;
}

export interface TestAiConnectionPayload {
  provider: AiProviderKey;
  model: string;
  baseUrl: string | null;
  apiKey?: string | null;
}

export interface TestAiConnectionResult {
  success: boolean;
  provider: string;
  model: string;
  latencyMs: number;
  message: string;
}

export interface AiModelOption {
  id: string;
  displayName: string;
}

export interface FetchAiModelsPayload {
  provider: AiProviderKey;
  baseUrl: string | null;
  apiKey?: string | null;
}

export interface FetchAiModelsResult {
  success: boolean;
  provider: string;
  models: AiModelOption[];
  message: string;
}

async function responseJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.message || `HTTP ${res.status} ${res.statusText}`);
  }
  return res.json() as Promise<T>;
}

function settingsList(value: unknown): CenterSettingDto[] {
  if (!Array.isArray(value) || !value.every(s => s && Number.isSafeInteger(s.settingId) && s.settingId > 0 && typeof s.settingKey === 'string'
    && (s.settingValue === null || typeof s.settingValue === 'string')) || new Set(value.map(s=>s.settingKey)).size !== value.length)
    throw new Error('Invalid settings response. Please reload and try again.');
  return value;
}

export const centerSettingApi = {
  async getAll(): Promise<CenterSettingDto[]> {
    const res = await fetch(`${API_BASE_URL}/centersettings`, { method: 'GET', headers: { ...getAuthHeaders() } });
    return settingsList(await responseJson<unknown>(res));
  },

  async getManagement(): Promise<CenterSettingDto[]> {
    const res = await fetch(`${API_BASE_URL}/centersettings/management`, {headers: {...getAuthHeaders()}, cache: 'no-store'});
    return settingsList(await responseJson<unknown>(res));
  },

  async getById(id: number): Promise<CenterSettingDto> {
    const res = await fetch(`${API_BASE_URL}/centersettings/${id}`, { method: 'GET', headers: { ...getAuthHeaders() } });
    return responseJson<CenterSettingDto>(res);
  },

  async updateBulk(settings: CenterSettingChange[]): Promise<CenterSettingDto[]> {
    const res = await fetch(`${API_BASE_URL}/centersettings/bulk`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ settings }),
    });
    const saved = settingsList(await responseJson<unknown>(res));
    if (saved.length !== settings.length || !settings.every(s => saved.some(row => row.settingKey === s.settingKey)))
      throw new Error('The server did not confirm all requested settings. Reload to check saved values before retrying.');
    return saved;
  },

  async getAiSettings(): Promise<AiGradingSettingsDto> {
    const res = await fetch(`${API_BASE_URL}/centersettings/ai`, {
      method: 'GET',
      headers: { ...getAuthHeaders() },
      cache: 'no-store',
    });
    return responseJson<AiGradingSettingsDto>(res);
  },

  async saveAiSettings(payload: UpdateAiGradingSettingsPayload): Promise<AiGradingSettingsDto> {
    const res = await fetch(`${API_BASE_URL}/centersettings/ai`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload),
    });
    return responseJson<AiGradingSettingsDto>(res);
  },

  async testAiConnection(payload: TestAiConnectionPayload): Promise<TestAiConnectionResult> {
    const res = await fetch(`${API_BASE_URL}/centersettings/ai/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload),
    });
    return responseJson<TestAiConnectionResult>(res);
  },

  async fetchAiModels(payload: FetchAiModelsPayload): Promise<FetchAiModelsResult> {
    const res = await fetch(`${API_BASE_URL}/centersettings/ai/models`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify(payload),
    });
    return responseJson<FetchAiModelsResult>(res);
  },
};

export default centerSettingApi;
