import { useState } from "react";
import { LinkIcon, CopyIcon, CheckIcon, CloseIcon, UsersIcon } from "./Icons";

export default function ShareModal({
  isOpen,
  onClose,
  roomCode,
  documentTitle,
  peerCount,
  onJoinRoom
}) {
  const [copiedField, setCopiedField] = useState(null);
  const [joinCode, setJoinCode] = useState("");
  const [joinError, setJoinError] = useState("");
  const [isJoining, setIsJoining] = useState(false);

  if (!isOpen) return null;

  const roomUrl = roomCode ? `${window.location.origin}/?room=${roomCode}` : "";

  function copyValue(value, field, inputId) {
    if (!value) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(value)
        .then(() => {
          setCopiedField(field);
          setTimeout(() => setCopiedField(null), 2000);
        })
        .catch(() => fallbackCopy(inputId, field));
    } else {
      fallbackCopy(inputId, field);
    }
  }

  function fallbackCopy(inputId, field) {
    const input = document.getElementById(inputId);
    if (input) {
      input.select();
      document.execCommand("copy");
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    }
  }

  async function handleJoinSubmit(e) {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (!cleaned) {
      setJoinError("Enter a room code to join.");
      return;
    }
    if (cleaned === roomCode) {
      setJoinError("You are already in this room.");
      return;
    }

    setJoinError("");
    setIsJoining(true);
    try {
      await onJoinRoom(cleaned);
      setJoinCode("");
      onClose();
    } catch (err) {
      setJoinError(err.message || "Could not join room.");
    } finally {
      setIsJoining(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-header-left">
            <LinkIcon className="modal-icon" />
            <h3 className="modal-title">Share or Join Room</h3>
          </div>
          <button className="icon-btn" onClick={onClose} title="Close">
            <CloseIcon />
          </button>
        </div>

        <div className="modal-body">
          <div className="room-info-card">
            <div className="room-info-row">
              <span className="room-info-label">Active Document</span>
              <span className="room-info-value">{documentTitle || "—"}</span>
            </div>
            <div className="room-info-row">
              <span className="room-info-label">Room Code</span>
              <span className="room-info-value font-mono">{roomCode || "..."}</span>
            </div>
            <div className="room-info-row">
              <span className="room-info-label">Online in Room</span>
              <span className="room-info-value peer-badge">
                <UsersIcon />
                <span>{peerCount} {peerCount === 1 ? "peer" : "peers"} online</span>
              </span>
            </div>
          </div>

          <div className="share-field-group">
            <label className="share-label" htmlFor="room-code-input">
              Room Code
            </label>
            <div className="share-input-wrapper">
              <input
                id="room-code-input"
                type="text"
                readOnly
                value={roomCode || ""}
                className="share-input"
                onClick={(e) => e.target.select()}
              />
              <button
                type="button"
                className={`copy-btn ${copiedField === "code" ? "copied" : ""}`}
                onClick={() => copyValue(roomCode, "code", "room-code-input")}
              >
                {copiedField === "code" ? (
                  <>
                    <CheckIcon />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <CopyIcon />
                    <span>Copy Code</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="share-field-group">
            <label className="share-label" htmlFor="room-share-input">
              Invite Link
            </label>
            <div className="share-input-wrapper">
              <input
                id="room-share-input"
                type="text"
                readOnly
                value={roomUrl}
                className="share-input"
                onClick={(e) => e.target.select()}
              />
              <button
                type="button"
                className={`copy-btn ${copiedField === "link" ? "copied" : ""}`}
                onClick={() => copyValue(roomUrl, "link", "room-share-input")}
              >
                {copiedField === "link" ? (
                  <>
                    <CheckIcon />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <CopyIcon />
                    <span>Copy Link</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <form className="share-field-group join-room-section" onSubmit={handleJoinSubmit}>
            <label className="share-label" htmlFor="join-room-input">
              Join Another Room
            </label>
            <div className="share-input-wrapper">
              <input
                id="join-room-input"
                type="text"
                placeholder="Enter 8-char room code"
                value={joinCode}
                onChange={(e) => {
                  setJoinCode(e.target.value.toUpperCase());
                  if (joinError) setJoinError("");
                }}
                className="share-input"
                maxLength={16}
              />
              <button type="submit" className="copy-btn join-btn" disabled={isJoining}>
                {isJoining ? "Joining..." : "Join"}
              </button>
            </div>
            {joinError && <p className="inline-error">{joinError}</p>}
          </form>

          <p className="modal-hint">
            Anyone with this room code or link joins the room and can collaborate across all documents in real time.
          </p>
        </div>
      </div>
    </div>
  );
}
