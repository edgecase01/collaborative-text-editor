import { TrashIcon, LogOutIcon, HistoryIcon } from "./Icons";

function formatRelativeTime(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString();
}

export default function HistoryPanel({
  user,
  history,
  isLoading,
  activeRoomCode,
  onSelectRoom,
  onRemoveRoom,
  onOpenAuth,
  onLogout
}) {
  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <span className="sidebar-title">History</span>
        {user && (
          <button
            className="icon-btn"
            onClick={onLogout}
            title="Sign Out"
            aria-label="Sign Out"
          >
            <LogOutIcon />
          </button>
        )}
      </div>

      {!user ? (
        <div className="history-empty-state">
          <HistoryIcon />
          <p className="history-empty-title">Save your rooms</p>
          <p className="modal-hint">
            Sign in or create an account to automatically save rooms, documents, and AI conversations.
          </p>
          <button type="button" className="copy-btn full-width-btn" onClick={onOpenAuth}>
            Sign In / Sign Up
          </button>
        </div>
      ) : (
        <div className="file-section">
          <div className="file-section-header">
            <span className="section-label" title={user.email}>
              {user.name}
            </span>
            <span className="file-count">{history.length}</span>
          </div>

          {isLoading ? (
            <div className="history-empty-state">
              <p className="modal-hint">Loading saved rooms...</p>
            </div>
          ) : history.length === 0 ? (
            <div className="history-empty-state">
              <p className="modal-hint">No saved rooms yet. Rooms you create or join appear here.</p>
            </div>
          ) : (
            <div className="history-list">
              {history.map((item) => {
                const isActive = item.roomCode === activeRoomCode;
                return (
                  <div
                    key={item.roomCode}
                    className={`history-card ${isActive ? "active" : ""}`}
                    onClick={() => onSelectRoom(item.roomCode)}
                  >
                    <div className="history-card-top">
                      <span className="history-room-code font-mono">{item.roomCode}</span>
                      <button
                        type="button"
                        className="file-delete-btn"
                        title="Remove from history"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveRoom(item.roomCode);
                        }}
                      >
                        <TrashIcon />
                      </button>
                    </div>
                    <div className="history-card-meta">
                      <span>{item.documentCount} {item.documentCount === 1 ? "doc" : "docs"}</span>
                      <span className="dot-divider">•</span>
                      <span>{item.messageCount} AI</span>
                      <span className="dot-divider">•</span>
                      <span>{formatRelativeTime(item.lastOpenedAt)}</span>
                    </div>
                    {item.documentTitles && item.documentTitles.length > 0 && (
                      <div className="history-card-docs" title={item.documentTitles.join(", ")}>
                        {item.documentTitles.join(", ")}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
