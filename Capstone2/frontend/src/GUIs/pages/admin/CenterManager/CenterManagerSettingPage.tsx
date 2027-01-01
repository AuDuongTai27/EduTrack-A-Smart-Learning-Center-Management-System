import { useRef, useState, type FormEvent } from 'react';
import PageHeader from '../../../components/Common/PageHeader';
import { DataState } from '../../../components/Common/DataState';
import { useReadQuery } from '../../../hooks/useReadQuery';
import centerSettingDAL from '../../../../DAL/centerSettingDAL';
import type { CenterSettingDto } from '../../../../BLL/models/CenterSettingDto';
import { CENTER_INFORMATION_KEYS, TUITION_SETTING_KEYS, settingsChanges, settingsDirty, settingsDraft, settingsErrors } from '../../../../BLL/services/centerSettingsService';
import { CENTER_SETTINGS_UPDATED_EVENT } from '../../../../contexts/CenterSettingsContext';
import AiGradingSettingsSection from './AiGradingSettingsSection';
import './center-manager-settings.css';

function SettingsSection({kind, settings}: {kind: 'information' | 'tuition'; settings: CenterSettingDto[]}) {
  const information = kind === 'information';
  const keys = information ? CENTER_INFORMATION_KEYS : TUITION_SETTING_KEYS;
  const title = information ? 'Center Information' : 'Tuition Settings';
  const [draft, setDraft] = useState(() => settingsDraft(settings, keys));
  const [saved, setSaved] = useState(draft);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const pending = useRef(false);
  const errors = settingsErrors(draft);
  const dirty = settingsDirty(draft, saved);
  const cycle = settings.find(s => s.settingKey === 'tuition_cycle')?.settingValue?.trim();
  const unsupportedCycle = !information && !!cycle && cycle.toLowerCase() !== 'monthly';
  function change(key: string, value: string) {
    setDraft(previous => ({...previous, [key]: value}));setError(null);setSuccess(false);
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (pending.current || !dirty || Object.keys(errors).length || unsupportedCycle) return;
    pending.current = true;setSaving(true);setError(null);setSuccess(false);
    try {
      const confirmed = await centerSettingDAL.saveSettings(settingsChanges(draft));
      const values = settingsDraft(confirmed, keys);
      setDraft(values);setSaved(values);setSuccess(true);
      if (information) window.dispatchEvent(new Event(CENTER_SETTINGS_UPDATED_EVENT));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save settings. Please try again.');
    } finally {pending.current = false;setSaving(false);}
  }
  const field = (key: string, label: string, type = 'text') => <div className="col-md-6" key={key}>
    <label className="form-label" htmlFor={key}>{label}{key === 'center_name' && <span aria-hidden="true"> *</span>}</label>
    <input id={key} type={type} className={`form-control${errors[key] ? ' is-invalid' : ''}`} value={draft[key]} title={draft[key]} maxLength={1000}
      placeholder={key === 'center_email' ? 'Enter email address' : undefined}
      required={key === 'center_name'} disabled={saving} aria-invalid={!!errors[key]} aria-describedby={errors[key] ? `${key}-error` : undefined}
      onChange={event => change(key, event.target.value)} />
    {errors[key] && <div id={`${key}-error`} className="invalid-feedback">{errors[key]}</div>}
  </div>;
  return <section className="card et-settings-card border-0 shadow-sm" aria-labelledby={`${kind}-title`}>
    <form onSubmit={event => void save(event)} noValidate>
      <div className="card-body">
        <h2 id={`${kind}-title`}><span className="et-settings-icon"><i className={`bi ${information ? 'bi-building' : 'bi-cash-stack'}`} aria-hidden="true" /></span>{title}</h2>
        {information ? <div className="row g-3 et-settings-fields">{field('center_name', 'Center Name')}{field('center_hotline', 'Phone Number', 'tel')}{field('center_email', 'Email', 'email')}{field('center_address', 'Address')}</div> : <div className="et-settings-configuration">
            <div className="et-setting-row"><span id="billing-cycle-label" className="form-label mb-0">Billing Cycle</span><span id="billing-cycle" className="et-settings-policy" aria-labelledby="billing-cycle-label">Monthly</span></div>
            <div className="et-setting-row"><div className="et-setting-copy"><label className="form-label mb-0" htmlFor="tuition_due_day">Payment Due Day</label>
              <p id="tuition-due-help" className="text-muted mb-0 mt-1">Changes apply to newly generated invoices only.</p></div>
              <div className="et-setting-control">
              <select id="tuition_due_day" className={`form-select${errors.tuition_due_day ? ' is-invalid' : ''}`} value={draft.tuition_due_day} disabled={saving}
                aria-invalid={!!errors.tuition_due_day} aria-describedby="tuition-due-help tuition-due-error" onChange={event => change('tuition_due_day', event.target.value)}>
                <option value="">Select a day</option>{Array.from({length:31}, (_, i) => <option key={i+1} value={i+1}>Day {i+1}</option>)}
              </select>
              {errors.tuition_due_day && <div id="tuition-due-error" className="invalid-feedback">{errors.tuition_due_day}</div>}
              </div>
            </div>
          </div>}
        {unsupportedCycle && <DataState size="compact" error message={`Stored billing cycle is ${cycle}. Monthly billing requires an approved correction of this legacy value before saving Tuition Settings.`} />}
        {error && <DataState size="compact" error message={error} />}
        {success && <p className="et-settings-success mb-0 mt-3" role="status"><i className="bi bi-check-circle me-2" aria-hidden="true" />{title} saved.</p>}
      </div>
      <div className="et-settings-footer"><button className="btn btn-primary fw-semibold" type="submit" disabled={!dirty || !!Object.keys(errors).length || saving || unsupportedCycle}>
        {saving ? <><span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />Saving...</> : 'Save Changes'}
      </button></div>
    </form>
  </section>;
}

export default function CenterManagerSettingPage() {
  const query = useReadQuery(async () => (await centerSettingDAL.getManagementSettings()).data);
  const header = <PageHeader title="Settings" breadcrumbItems={[{label:'Center Manager',path:'/center-manager'},{label:'Settings'}]} />;
  return <>{header}{query.error ? <DataState context="settings" size="page" error message={query.error} onRetry={query.reload} retrying={query.loading} />
    : query.loading || query.data === null ? <div className="py-4 text-muted" role="status"><span className="spinner-border spinner-border-sm me-2" />Loading settings...</div>
    : <div className="et-settings"><SettingsSection kind="information" settings={query.data} /><SettingsSection kind="tuition" settings={query.data} /><AiGradingSettingsSection /></div>}</>;
}
