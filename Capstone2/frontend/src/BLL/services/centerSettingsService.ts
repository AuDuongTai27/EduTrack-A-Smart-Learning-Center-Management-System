import type { CenterSettingDto } from '../models/CenterSettingDto';
import type { CenterSettingChange } from '../../api/centerSettingApi';

export const CENTER_INFORMATION_KEYS = ['center_name', 'center_hotline', 'center_email', 'center_address'] as const;
export const TUITION_SETTING_KEYS = ['tuition_due_day'] as const;
export type SettingsDraft = Record<string, string>;
export function settingsDraft(settings: CenterSettingDto[], keys: readonly string[]): SettingsDraft {
  return Object.fromEntries(keys.map(key => [key, settings.find(s => s.settingKey === key)?.settingValue ?? '']));
}
export function settingsChanges(draft: SettingsDraft): CenterSettingChange[] {
  return Object.entries(draft).map(([settingKey, value]) => ({settingKey, settingValue: value.trim()}));
}
export function settingsErrors(draft: SettingsDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const [key, value] of Object.entries(draft)) {
    if (value.length > 1000) errors[key] = 'Use at most 1000 characters.';
    else if (key === 'center_name' && !value.trim()) errors[key] = 'Center Name is required.';
    else if (key === 'center_email' && value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) errors[key] = 'Please enter a valid email address.';
    else if (key === 'tuition_due_day' && !/^(?:[1-9]|[12]\d|3[01])$/.test(value.trim())) errors[key] = 'Select a payment due day from 1 to 31.';
  }
  return errors;
}
export function settingsDirty(draft: SettingsDraft, saved: SettingsDraft): boolean {
  return Object.keys(draft).some(key => draft[key].trim() !== (saved[key] ?? '').trim());
}
