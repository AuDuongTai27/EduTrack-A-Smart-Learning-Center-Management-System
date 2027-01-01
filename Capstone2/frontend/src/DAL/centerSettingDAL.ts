import {
  centerSettingApi,
  type AiGradingSettingsDto,
  type CenterSettingChange,
  type FetchAiModelsPayload,
  type FetchAiModelsResult,
  type TestAiConnectionPayload,
  type TestAiConnectionResult,
  type UpdateAiGradingSettingsPayload,
} from '../api/centerSettingApi';
import type { CenterSettingDto } from '../BLL/models/CenterSettingDto';

export interface CenterSettingsFetchResult {
  data: CenterSettingDto[];
  isLiveApi: boolean;
  error?: string | null;
}
export interface CenterSettingDetailFetchResult {
  data: CenterSettingDto | null;
  isLiveApi: boolean;
  error?: string | null;
}

export const centerSettingDAL = {
  async getManagementSettings(): Promise<CenterSettingsFetchResult> {
    return {data: await centerSettingApi.getManagement(), isLiveApi: true};
  },
  async getAllSettings(): Promise<CenterSettingsFetchResult> {
    const data = await centerSettingApi.getAll();
    return { data, isLiveApi: true };
  },

  async getSettingById(id: number): Promise<CenterSettingDetailFetchResult> {
    const data = await centerSettingApi.getById(id);
    return { data, isLiveApi: true };
  },

  async saveSettings(settings: CenterSettingChange[]): Promise<CenterSettingDto[]> {
    return centerSettingApi.updateBulk(settings);
  },

  async getAiSettings(): Promise<AiGradingSettingsDto> {
    return centerSettingApi.getAiSettings();
  },

  async saveAiSettings(payload: UpdateAiGradingSettingsPayload): Promise<AiGradingSettingsDto> {
    return centerSettingApi.saveAiSettings(payload);
  },

  async testAiConnection(payload: TestAiConnectionPayload): Promise<TestAiConnectionResult> {
    return centerSettingApi.testAiConnection(payload);
  },

  async fetchAiModels(payload: FetchAiModelsPayload): Promise<FetchAiModelsResult> {
    return centerSettingApi.fetchAiModels(payload);
  },

  getSettingValue(settings: CenterSettingDto[], key: string, defaultValue = ''): string {
    const found = settings.find(s => s.settingKey.toLowerCase() === key.toLowerCase());
    return found?.settingValue ?? defaultValue;
  },
};

export default centerSettingDAL;
