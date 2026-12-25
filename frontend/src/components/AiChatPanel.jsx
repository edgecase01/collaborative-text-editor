import { useState, useEffect, useRef } from "react";
import { SparklesIcon, SettingsIcon, CloseIcon, SendIcon, FileIcon } from "./Icons";

const STORAGE_KEY = "collab_ai_settings";

const PROVIDER_DEFAULTS = {
  gemini: { label: "Gemini", placeholder: "AIza...", modelPlaceholder: "gemini-2.0-flash" },
  openai: { label: "OpenAI", placeholder: "sk-...", modelPlaceholder: "gpt-4o-mini" },
  groq: { label: "Groq", placeholder: "gsk_...", modelPlaceholder: "llama-3.3-70b-versatile" }
};

function loadAiSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { provider: "gemini", apiKey: "", model: "" };
    const parsed = JSON.parse(raw);
    return {
      provider: PROVIDER_DEFAULTS[parsed.provider] ? parsed.provider : "gemini",
      apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : "",
      model: typeof parsed.model === "string" ? parsed.model : ""
    };
  } catch {
    return { provider: "gemini", apiKey: "", model: "" };
  }
}

export default function AiChatPanel({
  isOpen,
  onClose,
  roomCode,
  messages,
  onAsk,
  onSelectDocument
}) {
  const [settings, setSettings] = useState(loadAiSettings);
  const [showSettings, setShowSettings] = useState(() => !loadAiSettings().apiKey);
  const [question, setQuestion] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {}
  }, [settings]);

  useEffect(() => {
    if (isOpen && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen]);

  if (!isOpen) return null;

  const providerMeta = PROVIDER_DEFAULTS[settings.provider] || PROVIDER_DEFAULTS.gemini;

  async function handleSend(e) {
    if (e) e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || isSending) return;

    if (!settings.apiKey.trim()) {
      setShowSettings(true);
      setError("Add your API key below before asking the AI.");
      return;
    }

    setError("");
    setIsSending(true);
    setQuestion("");

    try {
      await onAsk(trimmed, settings);
    } catch (err) {
      setError(err.message || "Failed to get AI response.");
      setQuestion(trimmed);
    } finally {
      setIsSending(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  return (
    <aside className="ai-panel" aria-label="AI Assistant">
      <div className="ai-panel-header">
        <div className="ai-panel-title">
          <SparklesIcon className="modal-icon" />
          <span>Room AI</span>
        </div>
        <div className="ai-panel-actions">
          <button
            type="button"
            className={`icon-btn ${showSettings ? "active" : ""}`}
            onClick={() => setShowSettings((prev) => !prev)}
            title="AI API Key Settings"
            aria-label="AI API Key Settings"
          >
            <SettingsIcon />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            title="Close AI Panel"
            aria-label="Close AI Panel"
          >
            <CloseIcon />
          </button>
        </div>
      </div>

      {showSettings && (
        <div className="ai-settings-drawer">
          <div className="share-field-group">
            <label className="share-label" htmlFor="ai-provider">
              Provider
            </label>
            <select
              id="ai-provider"
              className="share-input"
              value={settings.provider}
              onChange={(e) => setSettings((s) => ({ ...s, provider: e.target.value, model: "" }))}
            >
              <option value="gemini">Google Gemini</option>
              <option value="openai">OpenAI</option>
              <option value="groq">Groq</option>
            </select>
          </div>

          <div className="share-field-group">
            <label className="share-label" htmlFor="ai-api-key">
              {providerMeta.label} API Key
            </label>
            <input
              id="ai-api-key"
              type="password"
              className="share-input"
              placeholder={providerMeta.placeholder}
              value={settings.apiKey}
              onChange={(e) => {
                setSettings((s) => ({ ...s, apiKey: e.target.value }));
                if (error) setError("");
              }}
              autoComplete="off"
            />
          </div>

          <div className="share-field-group">
            <label className="share-label" htmlFor="ai-model">
              Model (optional)
            </label>
            <input
              id="ai-model"
              type="text"
              className="share-input"
              placeholder={providerMeta.modelPlaceholder}
              value={settings.model}
              onChange={(e) => setSettings((s) => ({ ...s, model: e.target.value }))}
            />
          </div>

          <div className="ai-settings-footer">
            <span className="modal-hint">Stored only in your browser.</span>
            {settings.apiKey && (
              <button
                type="button"
                className="text-link-btn"
                onClick={() => setSettings((s) => ({ ...s, apiKey: "" }))}
              >
                Clear key
              </button>
            )}
          </div>
        </div>
      )}

      <div className="ai-messages-list">
        {messages.length === 0 ? (
          <div className="ai-empty-state">
            <SparklesIcon className="modal-icon" />
            <p className="history-empty-title">Ask anything about room {roomCode}</p>
            <p className="modal-hint">
              The AI searches across all documents in this room using local embeddings and your own API key. Conversations are shared with everyone in the room.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className={`ai-message ${msg.role}`}>
              <div className="ai-message-author">
                {msg.role === "assistant" ? "AI Assistant" : msg.userName || "Guest"}
              </div>
              <div className="ai-message-content">{msg.content}</div>
              {msg.sources && msg.sources.length > 0 && (
                <div className="ai-sources">
                  {msg.sources.map((src) => (
                    <button
                      key={src.documentId}
                      type="button"
                      className="ai-source-chip"
                      title={`Open ${src.documentTitle}`}
                      onClick={() => onSelectDocument && onSelectDocument(src.documentId)}
                    >
                      <FileIcon width="11" height="11" />
                      <span>{src.documentTitle}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
        {isSending && (
          <div className="ai-message assistant thinking">
            <div className="ai-message-author">AI Assistant</div>
            <div className="ai-message-content">Searching room docs & thinking...</div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {error && <div className="ai-error-banner">{error}</div>}

      <form className="ai-composer" onSubmit={handleSend}>
        <textarea
          className="ai-input"
          placeholder={settings.apiKey ? "Ask about any doc in this room..." : "Add your API key in Settings first..."}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={2}
          disabled={isSending}
        />
        <button
          type="submit"
          className="copy-btn ai-send-btn"
          disabled={isSending || !question.trim()}
          title="Send question"
        >
          <SendIcon />
        </button>
      </form>
    </aside>
  );
}
