import { useEffect, useRef, useState, type FormEvent } from 'react';
import { DataState } from '../../../components/Common/DataState';
import centerSettingDAL from '../../../../DAL/centerSettingDAL';
import type {
  AiGradingSettingsDto,
  AiModelOption,
  AiProviderKey,
  TestAiConnectionResult,
} from '../../../../api/centerSettingApi';

interface ProviderPreset {
  key: AiProviderKey;
  label: string;
  defaultBaseUrl: string;
  defaultModel: string;
  suggestedModels: string[];
  helperNote: string;
}

const PROVIDER_PRESETS: Record<AiProviderKey, ProviderPreset> = {
  gemini: {
    key: 'gemini',
    label: 'Google Gemini (Free — Recommended)',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-3.5-flash-lite',
    suggestedModels: ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-flash-lite-latest'],
    helperNote: 'Native multimodal support for PDF scans and handwritten images via Google AI Studio free tier.',
  },
  huggingface: {
    key: 'huggingface',
    label: 'Hugging Face (Free)',
    defaultBaseUrl: 'https://router.huggingface.co/v1',
    defaultModel: 'Qwen/Qwen2.5-72B-Instruct',
    suggestedModels: ['Qwen/Qwen2.5-72B-Instruct', 'meta-llama/Llama-3.3-70B-Instruct', 'mistralai/Mistral-7B-Instruct-v0.3'],
    helperNote: 'OpenAI-compatible Inference Router. Best suited for text/Word submissions on the free tier.',
  },
  openai: {
    key: 'openai',
    label: 'OpenAI',
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    suggestedModels: ['gpt-4o-mini', 'gpt-4o'],
    helperNote: 'Paid API option compatible with previous Capstone II configurations.',
  },
  custom: {
    key: 'custom',
    label: 'Custom (OpenAI-Compatible)',
    defaultBaseUrl: '',
    defaultModel: '',
    suggestedModels: [],
    helperNote: 'Connect any OpenAI-compatible endpoint such as Groq, DeepSeek, OpenRouter, or local Ollama.',
  },
};

export default function AiGradingSettingsSection() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [savedConfig, setSavedConfig] = useState<AiGradingSettingsDto | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [provider, setProvider] = useState<AiProviderKey>('gemini');
  const [model, setModel] = useState('gemini-3.5-flash-lite');
  const [baseUrl, setBaseUrl] = useState(PROVIDER_PRESETS.gemini.defaultBaseUrl);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [clearApiKey, setClearApiKey] = useState(false);

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [fetchedModels, setFetchedModels] = useState<AiModelOption[]>([]);
  const [fetchModelsMsg, setFetchModelsMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [testResult, setTestResult] = useState<TestAiConnectionResult | null>(null);

  const pendingSave = useRef(false);

  const applyServerConfig = (cfg: AiGradingSettingsDto) => {
    const key: AiProviderKey = cfg.provider in PROVIDER_PRESETS ? cfg.provider : 'gemini';
    setSavedConfig(cfg);
    setEnabled(cfg.enabled);
    setProvider(key);
    setModel(cfg.model || PROVIDER_PRESETS[key].defaultModel);
    setBaseUrl(cfg.baseUrl || PROVIDER_PRESETS[key].defaultBaseUrl);
    setApiKeyInput('');
    setClearApiKey(false);
  };

  const loadSettings = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const cfg = await centerSettingDAL.getAiSettings();
      applyServerConfig(cfg);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load AI Grading settings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSettings();
  }, []);

  const handleProviderChange = (next: AiProviderKey) => {
    const preset = PROVIDER_PRESETS[next];
    setProvider(next);
    setBaseUrl(preset.defaultBaseUrl);
    setModel(preset.defaultModel);
    setErrorMsg(null);
    setSaveSuccess(false);
    setTestResult(null);
    setFetchedModels([]);
    setFetchModelsMsg(null);
  };

  const preset = PROVIDER_PRESETS[provider];
  const isCustom = provider === 'custom';
  const hasEffectiveKey = Boolean(apiKeyInput.trim()) || (Boolean(savedConfig?.hasApiKey) && !clearApiKey);

  const dirty = savedConfig !== null && (
    enabled !== savedConfig.enabled ||
    provider !== savedConfig.provider ||
    model.trim() !== (savedConfig.model || '').trim() ||
    (isCustom && baseUrl.trim() !== (savedConfig.baseUrl || '').trim()) ||
    apiKeyInput.trim().length > 0 ||
    clearApiKey
  );

  const handleFetchModels = async () => {
    if (fetchingModels || testing || saving) return;
    setFetchingModels(true);
    setFetchModelsMsg(null);
    setErrorMsg(null);
    try {
      const result = await centerSettingDAL.fetchAiModels({
        provider,
        baseUrl: isCustom ? baseUrl.trim() : preset.defaultBaseUrl,
        apiKey: apiKeyInput.trim() || undefined,
      });
      if (result.success) {
        setFetchedModels(result.models);
        setFetchModelsMsg({ ok: result.models.length > 0, text: result.message });
      } else {
        setFetchedModels([]);
        setFetchModelsMsg({ ok: false, text: result.message });
      }
    } catch (err) {
      setFetchedModels([]);
      setFetchModelsMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to fetch models from provider.',
      });
    } finally {
      setFetchingModels(false);
    }
  };

  const handleTestConnection = async () => {
    if (testing || saving) return;
    setTesting(true);
    setErrorMsg(null);
    setSaveSuccess(false);
    setTestResult(null);
    try {
      const result = await centerSettingDAL.testAiConnection({
        provider,
        model: model.trim(),
        baseUrl: isCustom ? baseUrl.trim() : preset.defaultBaseUrl,
        apiKey: apiKeyInput.trim() || undefined,
      });
      setTestResult(result);
    } catch (err) {
      setTestResult({
        success: false,
        provider,
        model: model.trim(),
        latencyMs: 0,
        message: err instanceof Error ? err.message : 'Unable to test AI connection.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    if (pendingSave.current || saving || testing || !dirty) return;

    if (isCustom && !baseUrl.trim()) {
      setErrorMsg('Base URL is required for the Custom provider.');
      return;
    }
    if (!model.trim()) {
      setErrorMsg('Model name is required.');
      return;
    }
    if (enabled && !hasEffectiveKey) {
      setErrorMsg('An API key is required before enabling AI Grading.');
      return;
    }

    pendingSave.current = true;
    setSaving(true);
    setErrorMsg(null);
    setSaveSuccess(false);
    try {
      const saved = await centerSettingDAL.saveAiSettings({
        enabled,
        provider,
        model: model.trim(),
        baseUrl: isCustom ? baseUrl.trim() : preset.defaultBaseUrl,
        apiKey: apiKeyInput.trim() || undefined,
        clearApiKey,
      });
      applyServerConfig(saved);
      setSaveSuccess(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save AI Grading settings.');
    } finally {
      pendingSave.current = false;
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <section className="card et-settings-card border-0 shadow-sm" aria-labelledby="ai-grading-title">
        <div className="card-body">
          <h2 id="ai-grading-title">
            <span className="et-settings-icon"><i className="bi bi-stars" aria-hidden="true" /></span>
            AI Grading Configuration
          </h2>
          <div className="py-2 text-muted" role="status">
            <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
            Loading AI configuration...
          </div>
        </div>
      </section>
    );
  }

  if (loadError) {
    return (
      <section className="card et-settings-card border-0 shadow-sm" aria-labelledby="ai-grading-title">
        <div className="card-body">
          <h2 id="ai-grading-title">
            <span className="et-settings-icon"><i className="bi bi-stars" aria-hidden="true" /></span>
            AI Grading Configuration
          </h2>
          <DataState size="compact" error message={loadError} onRetry={() => void loadSettings()} />
        </div>
      </section>
    );
  }

  return (
    <section className="card et-settings-card border-0 shadow-sm" aria-labelledby="ai-grading-title">
      <form onSubmit={(e) => void handleSave(e)} noValidate>
        <div className="card-body">
          <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
            <h2 id="ai-grading-title" className="mb-0">
              <span className="et-settings-icon"><i className="bi bi-stars" aria-hidden="true" /></span>
              AI Grading Configuration
            </h2>
            <span className={`badge rounded-pill px-3 py-2 fw-semibold ${enabled && savedConfig?.hasApiKey ? 'bg-success-subtle text-success border border-success-subtle' : 'bg-secondary-subtle text-secondary border border-secondary-subtle'}`}>
              {enabled && savedConfig?.hasApiKey ? 'Active' : 'Disabled'}
            </span>
          </div>

          <div className="et-settings-configuration">
            {/* Enable toggle */}
            <div className="et-setting-row">
              <div className="et-setting-copy">
                <label className="form-label mb-0" htmlFor="ai_enabled">Enable AI-Assisted Grading</label>
                <p className="text-muted mb-0 mt-1">
                  Only assigned main Teachers can run AI grading (Human-in-the-loop). Teaching Assistants never see AI controls.
                </p>
              </div>
              <div className="form-check form-switch m-0">
                <input
                  id="ai_enabled"
                  type="checkbox"
                  className="form-check-input"
                  role="switch"
                  style={{ width: '2.75rem', height: '1.4rem', cursor: 'pointer' }}
                  checked={enabled}
                  disabled={saving || testing}
                  onChange={(e) => {
                    setEnabled(e.target.checked);
                    setErrorMsg(null);
                    setSaveSuccess(false);
                  }}
                />
              </div>
            </div>

            {/* Provider & Model fields */}
            <div className="row g-3 et-settings-fields pt-3 border-top" style={{ borderColor: '#e6eee9' }}>
              <div className="col-md-6">
                <label className="form-label" htmlFor="ai_provider">AI Provider</label>
                <select
                  id="ai_provider"
                  className="form-select"
                  value={provider}
                  disabled={saving || testing}
                  onChange={(e) => handleProviderChange(e.target.value as AiProviderKey)}
                >
                  <option value="gemini">{PROVIDER_PRESETS.gemini.label}</option>
                  <option value="huggingface">{PROVIDER_PRESETS.huggingface.label}</option>
                  <option value="openai">{PROVIDER_PRESETS.openai.label}</option>
                  <option value="custom">{PROVIDER_PRESETS.custom.label}</option>
                </select>
                <small className="text-muted d-block mt-1">{preset.helperNote}</small>
              </div>

              <div className="col-md-6">
                <label className="form-label" htmlFor="ai_model">Model Name</label>
                <div className="input-group">
                  <input
                    id="ai_model"
                    type="text"
                    list={`ai-model-options-${provider}`}
                    className="form-control"
                    value={model}
                    maxLength={200}
                    placeholder={preset.defaultModel || 'Enter model identifier'}
                    disabled={saving || testing}
                    onChange={(e) => {
                      setModel(e.target.value);
                      setErrorMsg(null);
                      setSaveSuccess(false);
                      setTestResult(null);
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-outline-secondary d-inline-flex align-items-center gap-1 text-nowrap"
                    disabled={fetchingModels || testing || saving || !hasEffectiveKey || (isCustom && !baseUrl.trim())}
                    title="Fetch live available models using your API key"
                    onClick={() => void handleFetchModels()}
                  >
                    {fetchingModels ? (
                      <>
                        <span className="spinner-border spinner-border-sm" aria-hidden="true" />
                        <span>Fetching...</span>
                      </>
                    ) : (
                      <>
                        <i className="bi bi-arrow-clockwise" aria-hidden="true" />
                        <span>Fetch Models</span>
                      </>
                    )}
                  </button>
                </div>

                {fetchModelsMsg && (
                  <small className={`d-block mt-1 ${fetchModelsMsg.ok ? 'text-success' : 'text-danger'}`}>
                    <i className={`bi ${fetchModelsMsg.ok ? 'bi-check-circle-fill' : 'bi-exclamation-circle-fill'} me-1`} aria-hidden="true" />
                    {fetchModelsMsg.text}
                  </small>
                )}

                {fetchedModels.length > 0 && (
                  <select
                    aria-label="Select a fetched model"
                    className="form-select form-select-sm mt-2"
                    value={fetchedModels.some((m) => m.id === model) ? model : ''}
                    disabled={saving || testing}
                    onChange={(e) => {
                      if (!e.target.value) return;
                      setModel(e.target.value);
                      setErrorMsg(null);
                      setSaveSuccess(false);
                      setTestResult(null);
                    }}
                  >
                    <option value="">Select from {fetchedModels.length} fetched models...</option>
                    {fetchedModels.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.displayName && m.displayName !== m.id ? `${m.id} (${m.displayName})` : m.id}
                      </option>
                    ))}
                  </select>
                )}

                {preset.suggestedModels.length > 0 && (
                  <>
                    <datalist id={`ai-model-options-${provider}`}>
                      {preset.suggestedModels.map((m) => (
                        <option key={m} value={m} />
                      ))}
                    </datalist>
                    <div className="d-flex flex-wrap gap-1 mt-2">
                      {preset.suggestedModels.map((m) => (
                        <button
                          key={m}
                          type="button"
                          className={`btn btn-sm py-0 px-2 rounded-pill ${model === m ? 'btn-primary' : 'btn-outline-secondary'}`}
                          style={{ fontSize: '0.75rem' }}
                          disabled={saving || testing}
                          onClick={() => {
                            setModel(m);
                            setErrorMsg(null);
                            setSaveSuccess(false);
                            setTestResult(null);
                          }}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <div className="col-12">
                <label className="form-label" htmlFor="ai_base_url">
                  API Base URL {isCustom && <span aria-hidden="true">*</span>}
                </label>
                <input
                  id="ai_base_url"
                  type="url"
                  className="form-control"
                  value={isCustom ? baseUrl : preset.defaultBaseUrl}
                  maxLength={500}
                  placeholder="https://api.example.com/v1"
                  readOnly={!isCustom}
                  disabled={saving || testing}
                  style={!isCustom ? { backgroundColor: '#f8fafc', color: '#4b5563' } : undefined}
                  onChange={(e) => {
                    setBaseUrl(e.target.value);
                    setErrorMsg(null);
                    setSaveSuccess(false);
                    setTestResult(null);
                    setFetchedModels([]);
                    setFetchModelsMsg(null);
                  }}
                />
                {!isCustom && (
                  <small className="text-muted d-block mt-1">
                    Managed automatically for this preset. Select &ldquo;Custom (OpenAI-Compatible)&rdquo; to specify a custom endpoint.
                  </small>
                )}
              </div>

              <div className="col-12">
                <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-1">
                  <label className="form-label mb-0" htmlFor="ai_api_key">API Key</label>
                  {savedConfig?.hasApiKey && !clearApiKey && (
                    <div className="d-flex align-items-center gap-2">
                      <span className="badge bg-light text-dark border font-monospace">
                        <i className="bi bi-shield-lock-fill text-success me-1" aria-hidden="true" />
                        Saved: {savedConfig.maskedApiKey}
                      </span>
                      <button
                        type="button"
                        className="btn btn-link btn-sm text-danger p-0 text-decoration-none"
                        disabled={saving || testing}
                        onClick={() => {
                          setClearApiKey(true);
                          setSaveSuccess(false);
                          setTestResult(null);
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  )}
                  {clearApiKey && (
                    <span className="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle">
                      Key will be removed on save
                    </span>
                  )}
                </div>

                <div className="input-group">
                  <input
                    id="ai_api_key"
                    type={showKey ? 'text' : 'password'}
                    className="form-control font-monospace"
                    value={apiKeyInput}
                    maxLength={500}
                    autoComplete="new-password"
                    placeholder={
                      savedConfig?.hasApiKey && !clearApiKey
                        ? 'Leave blank to keep existing encrypted key'
                        : 'Paste your provider API key here'
                    }
                    disabled={saving || testing}
                    onChange={(e) => {
                      setApiKeyInput(e.target.value);
                      if (e.target.value.trim()) setClearApiKey(false);
                      setErrorMsg(null);
                      setSaveSuccess(false);
                      setTestResult(null);
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    aria-label={showKey ? 'Hide API key' : 'Show API key'}
                    onClick={() => setShowKey((prev) => !prev)}
                  >
                    <i className={`bi ${showKey ? 'bi-eye-slash' : 'bi-eye'}`} aria-hidden="true" />
                  </button>
                </div>
                <small className="text-muted d-block mt-1">
                  Encrypted at rest with ASP.NET Core Data Protection before saving to MySQL. Plaintext keys are never returned to the browser.
                </small>
              </div>
            </div>
          </div>

          {testResult && (
            <div
              className={`alert ${testResult.success ? 'alert-success' : 'alert-danger'} py-2 px-3 small mt-3 mb-0 d-flex align-items-center gap-2`}
              role="status"
            >
              <i className={`bi ${testResult.success ? 'bi-check-circle-fill' : 'bi-exclamation-triangle-fill'}`} aria-hidden="true" />
              <span>
                <strong>{testResult.success ? 'Test passed:' : 'Test failed:'}</strong> {testResult.message}
              </span>
            </div>
          )}

          {errorMsg && <DataState size="compact" error message={errorMsg} />}

          {saveSuccess && (
            <p className="et-settings-success mb-0 mt-3" role="status">
              <i className="bi bi-check-circle me-2" aria-hidden="true" />
              AI Grading Configuration saved.
              {savedConfig?.updatedByName ? ` (Updated by ${savedConfig.updatedByName})` : ''}
            </p>
          )}
        </div>

        <div className="et-settings-footer gap-2 flex-wrap">
          <button
            type="button"
            className="btn btn-outline-primary fw-semibold d-inline-flex align-items-center gap-1"
            disabled={testing || saving || !model.trim() || (isCustom && !baseUrl.trim())}
            onClick={() => void handleTestConnection()}
          >
            {testing ? (
              <>
                <span className="spinner-border spinner-border-sm" aria-hidden="true" />
                Testing...
              </>
            ) : (
              <>
                <i className="bi bi-plug" aria-hidden="true" />
                Test Connection
              </>
            )}
          </button>
          <button
            type="submit"
            className="btn btn-primary fw-semibold"
            disabled={!dirty || saving || testing}
          >
            {saving ? (
              <>
                <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
                Saving...
              </>
            ) : (
              'Save AI Settings'
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
