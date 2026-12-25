import { FileIcon, HistoryIcon, UserIcon, SunIcon, MoonIcon } from "./Icons";

export default function ActivityBar({
  isDark,
  onToggleTheme,
  activePanel,
  onSelectPanel,
  user,
  onOpenAuth
}) {
  return (
    <nav className="activity-bar" aria-label="Activity Bar">
      <div className="activity-bar-top">
        <button
          className={`activity-icon ${activePanel === "explorer" ? "active" : ""}`}
          onClick={() => onSelectPanel("explorer")}
          title="Explorer"
          aria-label="Explorer"
        >
          <FileIcon className="w-5 h-5" />
        </button>

        <button
          className={`activity-icon ${activePanel === "history" ? "active" : ""}`}
          onClick={() => onSelectPanel("history")}
          title="Saved Room History"
          aria-label="Saved Room History"
        >
          <HistoryIcon className="w-5 h-5" />
        </button>
      </div>

      <div className="activity-bar-bottom">
        <button
          className={`activity-icon ${user ? "signed-in" : ""}`}
          onClick={user ? () => onSelectPanel("history") : onOpenAuth}
          title={user ? `${user.name} (${user.email})` : "Sign In / Sign Up"}
          aria-label={user ? "Account" : "Sign In"}
        >
          <UserIcon />
        </button>

        <button
          className="activity-icon"
          onClick={onToggleTheme}
          title={isDark ? "Switch to Light Theme" : "Switch to Dark Theme"}
          aria-label="Toggle Theme"
        >
          {isDark ? <SunIcon /> : <MoonIcon />}
        </button>
      </div>
    </nav>
  );
}
