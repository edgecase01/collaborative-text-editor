import { useState, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import ActivityBar from "./components/ActivityBar";
import Sidebar from "./components/Sidebar";
import HistoryPanel from "./components/HistoryPanel";
import TabBar from "./components/TabBar";
import Editor from "./components/Editor";
import StatusBar from "./components/StatusBar";
import ShareModal from "./components/ShareModal";
import AuthModal from "./components/AuthModal";
import AiChatPanel from "./components/AiChatPanel";
import {
  computeOperations,
  applyOperations,
  transformPair,
  transformCursors
} from "./utils/operation";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:3000";
const WS_URL = import.meta.env.VITE_WS_URL || "ws://localhost:3000";

function updateUrl(roomCode, docId) {
  const params = new URLSearchParams();
  if (roomCode) params.set("room", roomCode);
  if (docId !== null && docId !== undefined) params.set("doc", String(docId));
  const query = params.toString();
  window.history.replaceState(null, "", query ? `?${query}` : "/");
}

function App() {
  const [roomCode, setRoomCode] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [text, setText] = useState("");
  const [cursorInfo, setCursorInfo] = useState({ line: 1, col: 1 });
  const [isConnected, setIsConnected] = useState(false);
  const [otStateName, setOtStateName] = useState("SYNCHRONIZED");
  const [revision, setRevision] = useState(0);
  const [peerCount, setPeerCount] = useState(1);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isAiOpen, setIsAiOpen] = useState(false);
  const [aiMessages, setAiMessages] = useState([]);
  const [activePanel, setActivePanel] = useState("explorer"); // "explorer" | "history"
  const [user, setUser] = useState(null);
  const [history, setHistory] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [isLoadingRoom, setIsLoadingRoom] = useState(true);
  const [roomError, setRoomError] = useState(null);
  const [fallbackJoinCode, setFallbackJoinCode] = useState("");
  const [isDark, setIsDark] = useState(() => {
    return localStorage.getItem("theme") !== "light";
  });

  const socketRef = useRef(null);
  const textareaRef = useRef(null);
  const pendingCursorRef = useRef(null);

  // Unique client ID to prevent echo loops / double application of self edits
  const clientIdRef = useRef(
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : Math.random().toString(36).substring(2) + Date.now().toString(36)
  );

  // OT Client State
  const stateRef = useRef("SYNCHRONIZED");
  const revisionRef = useRef(0);
  const pendingOpsRef = useRef(null);
  const bufferOpsRef = useRef(null);
  const docTextRef = useRef("");
  const activeIdRef = useRef(null);
  const roomCodeRef = useRef(null);

  activeIdRef.current = activeId;
  roomCodeRef.current = roomCode;

  // Toggle Theme
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
    localStorage.setItem("theme", isDark ? "dark" : "light");
  }, [isDark]);

  // Synchronously restore cursor position after React commits DOM text changes
  useLayoutEffect(() => {
    if (pendingCursorRef.current && textareaRef.current) {
      const { start, end } = pendingCursorRef.current;
      textareaRef.current.setSelectionRange(start, end);
      pendingCursorRef.current = null;
    }
  }, [text]);

  function updateOtState(newState) {
    stateRef.current = newState;
    setOtStateName(newState);
  }

  function updateRevision(newRev) {
    revisionRef.current = newRev;
    setRevision(newRev);
  }

  function sendWsMessage(type, payload) {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type, payload }));
    }
  }

  function sendOperations(docId, rev, ops) {
    sendWsMessage("APPLY_OPERATION", {
      documentId: docId,
      clientId: clientIdRef.current,
      revision: rev,
      operations: ops
    });
  }

  const applyRoomData = useCallback((data, preferredDocId = null) => {
    const nextRoomCode = data.roomCode;
    const list = Array.isArray(data.documents) ? data.documents : [];

    // Leave old document before switching rooms
    if (activeIdRef.current !== null && roomCodeRef.current && roomCodeRef.current !== nextRoomCode) {
      sendWsMessage("LEAVE_DOCUMENT", { documentId: activeIdRef.current });
    }

    let target = list[0] || null;
    if (preferredDocId !== null) {
      const matched = list.find((d) => String(d.id) === String(preferredDocId));
      if (matched) target = matched;
    }

    setRoomCode(nextRoomCode);
    roomCodeRef.current = nextRoomCode;
    setDocuments(list);
    setRoomError(null);
    setPeerCount(1);

    updateOtState("SYNCHRONIZED");
    pendingOpsRef.current = null;
    bufferOpsRef.current = null;

    if (target) {
      setActiveId(target.id);
      activeIdRef.current = target.id;
      const content = target.content || "";
      docTextRef.current = content;
      setText(content);
      updateRevision(target.revision ?? 0);
      updateUrl(nextRoomCode, target.id);

      sendWsMessage("JOIN_DOCUMENT", {
        roomCode: nextRoomCode,
        documentId: target.id,
        clientId: clientIdRef.current
      });
    } else {
      setActiveId(null);
      activeIdRef.current = null;
      docTextRef.current = "";
      setText("");
      updateRevision(0);
      updateUrl(nextRoomCode, null);

      sendWsMessage("JOIN_ROOM", {
        roomCode: nextRoomCode,
        clientId: clientIdRef.current
      });
    }
  }, []);

  const fetchHistory = useCallback(async () => {
    setIsLoadingHistory(true);
    try {
      const res = await fetch(`${API_BASE}/api/history`, {
        credentials: "include"
      });
      if (res.ok) {
        const data = await res.json();
        setHistory(Array.isArray(data.rooms) ? data.rooms : []);
      } else if (res.status === 401) {
        setHistory([]);
      }
    } catch (err) {
      console.error("Failed to fetch history:", err);
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  const createNewRoom = useCallback(async () => {
    setIsLoadingRoom(true);
    setRoomError(null);
    try {
      const res = await fetch(`${API_BASE}/api/rooms`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include"
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Failed to create room");
      }
      const data = await res.json();
      applyRoomData(data);
    } catch (err) {
      console.error("Failed to create room:", err);
      setRoomError(err.message || "Unable to create a room right now.");
    } finally {
      setIsLoadingRoom(false);
    }
  }, [applyRoomData]);

  const joinRoomByCode = useCallback(async (rawCode, preferredDocId = null) => {
    const code = rawCode.trim().toUpperCase();
    const res = await fetch(`${API_BASE}/api/rooms/${encodeURIComponent(code)}`, {
      credentials: "include"
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || `Room "${code}" not found`);
    }
    const data = await res.json();
    applyRoomData(data, preferredDocId);
    return data;
  }, [applyRoomData]);

  // 0. Restore Auth Session on Mount
  useEffect(() => {
    let isCancelled = false;
    async function restoreSession() {
      try {
        const res = await fetch(`${API_BASE}/api/auth/me`, {
          credentials: "include"
        });
        if (!isCancelled && res.ok) {
          const data = await res.json();
          setUser(data.user || null);
        }
      } catch (err) {
        console.error("Failed to restore session:", err);
      }
    }
    restoreSession();
    return () => {
      isCancelled = true;
    };
  }, []);

  // Load history when signed in or switching to history panel
  useEffect(() => {
    if (user && activePanel === "history") {
      fetchHistory();
    }
  }, [user, activePanel, roomCode, fetchHistory]);

  // Load room AI conversation history when room changes
  useEffect(() => {
    if (!roomCode) {
      setAiMessages([]);
      return;
    }
    let isCancelled = false;
    async function loadAiMessages() {
      try {
        const res = await fetch(`${API_BASE}/api/rooms/${encodeURIComponent(roomCode)}/ai/messages`, {
          credentials: "include"
        });
        if (!isCancelled && res.ok) {
          const data = await res.json();
          setAiMessages(Array.isArray(data.messages) ? data.messages : []);
        }
      } catch (err) {
        console.error("Failed to load AI messages:", err);
      }
    }
    loadAiMessages();
    return () => {
      isCancelled = true;
    };
  }, [roomCode]);

  async function handleAskAi(question, aiSettings) {
    if (!roomCodeRef.current) return;
    const headers = {
      "Content-Type": "application/json",
      "x-client-id": clientIdRef.current,
      "x-ai-provider": aiSettings.provider,
      "x-ai-api-key": aiSettings.apiKey
    };
    if (aiSettings.model && aiSettings.model.trim()) {
      headers["x-ai-model"] = aiSettings.model.trim();
    }

    const res = await fetch(`${API_BASE}/api/rooms/${encodeURIComponent(roomCodeRef.current)}/ai/ask`, {
      method: "POST",
      headers,
      credentials: "include",
      body: JSON.stringify({ question })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || "AI request failed");
    }

    setAiMessages((prev) => {
      const next = [...prev];
      if (data.userMessage && !next.some((m) => m.id === data.userMessage.id)) {
        next.push(data.userMessage);
      }
      if (data.assistantMessage && !next.some((m) => m.id === data.assistantMessage.id)) {
        next.push({
          ...data.assistantMessage,
          sources: Array.isArray(data.sources) ? data.sources : []
        });
      }
      return next;
    });
  }

  async function handleLogout() {
    try {
      await fetch(`${API_BASE}/api/auth/logout`, {
        method: "POST",
        credentials: "include"
      });
    } catch (err) {
      console.error("Logout failed:", err);
    } finally {
      setUser(null);
      setHistory([]);
    }
  }

  async function handleRemoveHistoryRoom(targetRoomCode) {
    try {
      const res = await fetch(`${API_BASE}/api/history/${encodeURIComponent(targetRoomCode)}`, {
        method: "DELETE",
        credentials: "include"
      });
      if (res.ok) {
        setHistory((prev) => prev.filter((item) => item.roomCode !== targetRoomCode));
      }
    } catch (err) {
      console.error("Failed to remove room from history:", err);
    }
  }

  async function handleSelectHistoryRoom(targetRoomCode) {
    try {
      await joinRoomByCode(targetRoomCode);
      setActivePanel("explorer");
    } catch (err) {
      console.error("Failed to open saved room:", err);
    }
  }

  function handleAuthSuccess(authenticatedUser) {
    setUser(authenticatedUser);
    fetchHistory();
  }

  // 1. Initial Room Bootstrapping (join ?room=CODE or instantly create one)
  useEffect(() => {
    let isCancelled = false;

    async function bootstrapRoom() {
      const params = new URLSearchParams(window.location.search);
      const roomParam = params.get("room");
      const docParam = params.get("doc");

      if (roomParam) {
        setIsLoadingRoom(true);
        setRoomError(null);
        try {
          if (!isCancelled) {
            await joinRoomByCode(roomParam, docParam);
          }
        } catch (err) {
          if (!isCancelled) {
            console.error("Failed to join room from URL:", err);
            setRoomError(err.message || "Room not found");
          }
        } finally {
          if (!isCancelled) setIsLoadingRoom(false);
        }
      } else if (!isCancelled) {
        await createNewRoom();
      }
    }

    bootstrapRoom();
    return () => {
      isCancelled = true;
    };
  }, [createNewRoom, joinRoomByCode]);

  // 2. WebSocket Connection Lifecycle with Clean Reconnect Guard
  useEffect(() => {
    let reconnectTimeout = null;
    let isCleanedUp = false;

    function connect() {
      if (isCleanedUp) return;

      const socket = new WebSocket(WS_URL);
      socketRef.current = socket;

      socket.onopen = () => {
        if (isCleanedUp) {
          socket.close();
          return;
        }
        setIsConnected(true);
        if (roomCodeRef.current && activeIdRef.current !== null) {
          socket.send(
            JSON.stringify({
              type: "JOIN_DOCUMENT",
              payload: {
                roomCode: roomCodeRef.current,
                documentId: activeIdRef.current,
                clientId: clientIdRef.current
              }
            })
          );
        } else if (roomCodeRef.current) {
          socket.send(
            JSON.stringify({
              type: "JOIN_ROOM",
              payload: {
                roomCode: roomCodeRef.current,
                clientId: clientIdRef.current
              }
            })
          );
        }
      };

      socket.onerror = (err) => {
        console.error("WebSocket error:", err);
      };

      socket.onclose = () => {
        setIsConnected(false);
        setPeerCount(1);
        if (!isCleanedUp) {
          reconnectTimeout = setTimeout(connect, 2000);
        }
      };

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          const { type, payload } = data;

          if (type === "JOINED_ROOM" || type === "ROOM_PRESENCE") {
            if (payload && payload.roomCode && payload.roomCode !== roomCodeRef.current) {
              return;
            }
            if (payload && payload.peerCount !== undefined) {
              setPeerCount(payload.peerCount);
            }
            return;
          }

          if (type === "DOCUMENT_CREATED") {
            if (!payload || payload.roomCode !== roomCodeRef.current || !payload.document) {
              return;
            }
            setDocuments((prev) => {
              if (prev.some((d) => d.id === payload.document.id)) return prev;
              return [...prev, payload.document];
            });
            return;
          }

          if (type === "DOCUMENT_DELETED") {
            if (!payload || payload.roomCode !== roomCodeRef.current) {
              return;
            }
            const deletedId = payload.documentId;
            setDocuments((prev) => {
              const remaining = prev.filter((d) => d.id !== deletedId);
              if (deletedId === activeIdRef.current) {
                const next = remaining[0] || null;
                if (next) {
                  setActiveId(next.id);
                  activeIdRef.current = next.id;
                  const nextContent = next.content || "";
                  docTextRef.current = nextContent;
                  setText(nextContent);
                  updateRevision(next.revision ?? 0);
                  updateOtState("SYNCHRONIZED");
                  pendingOpsRef.current = null;
                  bufferOpsRef.current = null;
                  updateUrl(roomCodeRef.current, next.id);
                  sendWsMessage("JOIN_DOCUMENT", {
                    roomCode: roomCodeRef.current,
                    documentId: next.id,
                    clientId: clientIdRef.current
                  });
                } else {
                  setActiveId(null);
                  activeIdRef.current = null;
                  docTextRef.current = "";
                  setText("");
                  updateRevision(0);
                  updateUrl(roomCodeRef.current, null);
                }
              }
              return remaining;
            });
            return;
          }

          if (type === "AI_MESSAGE_CREATED") {
            if (!payload || payload.roomCode !== roomCodeRef.current || !payload.message) {
              return;
            }
            setAiMessages((prev) => {
              if (prev.some((m) => m.id === payload.message.id)) return prev;
              const entry = payload.sources
                ? { ...payload.message, sources: payload.sources }
                : payload.message;
              return [...prev, entry];
            });
            return;
          }

          if (type === "ERROR") {
            console.error("WebSocket server error:", payload);
            return;
          }

          // Ignore document-scoped messages for other documents
          if (payload && payload.documentId !== undefined && payload.documentId !== activeIdRef.current) {
            return;
          }

          if (type === "JOINED_DOCUMENT") {
            updateRevision(payload.revision ?? 0);
            if (payload.peerCount !== undefined) {
              setPeerCount(payload.peerCount);
            }
            const content = payload.content ?? "";
            docTextRef.current = content;
            updateOtState("SYNCHRONIZED");
            pendingOpsRef.current = null;
            bufferOpsRef.current = null;
            setText(content);
          } else if (type === "OPERATION_ACK") {
            updateRevision(payload.revision);

            if (stateRef.current === "AWAITING_CONFIRM") {
              pendingOpsRef.current = null;
              updateOtState("SYNCHRONIZED");
            } else if (stateRef.current === "AWAITING_WITH_BUFFER") {
              const nextOps = bufferOpsRef.current || [];
              pendingOpsRef.current = nextOps;
              bufferOpsRef.current = null;
              updateOtState("AWAITING_CONFIRM");
              sendOperations(activeIdRef.current, revisionRef.current, nextOps);
            }
          } else if (type === "OPERATION_APPLIED") {
            if (payload.clientId && payload.clientId === clientIdRef.current) {
              return;
            }

            const remoteOps = payload.operations;
            if (!remoteOps || remoteOps.length === 0) return;

            let opsToApply = remoteOps;

            if (stateRef.current === "SYNCHRONIZED") {
              updateRevision(payload.revision);
              opsToApply = remoteOps;
            } else if (stateRef.current === "AWAITING_CONFIRM") {
              updateRevision(payload.revision);
              const [remotePrime, pendingPrime] = transformPair(remoteOps, pendingOpsRef.current, true);
              opsToApply = remotePrime;
              pendingOpsRef.current = pendingPrime;
            } else if (stateRef.current === "AWAITING_WITH_BUFFER") {
              updateRevision(payload.revision);
              const [remotePrime1, pendingPrime] = transformPair(remoteOps, pendingOpsRef.current, true);
              pendingOpsRef.current = pendingPrime;

              const [remotePrime2, bufferPrime] = transformPair(remotePrime1, bufferOpsRef.current, true);
              bufferOpsRef.current = bufferPrime;
              opsToApply = remotePrime2;
            }

            if (textareaRef.current) {
              const start = textareaRef.current.selectionStart;
              const end = textareaRef.current.selectionEnd;
              const newStart = transformCursors(start, opsToApply);
              const newEnd = transformCursors(end, opsToApply);
              pendingCursorRef.current = { start: newStart, end: newEnd };
            }

            const updatedText = applyOperations(docTextRef.current, opsToApply);
            docTextRef.current = updatedText;
            setText(updatedText);
          } else if (type === "DOCUMENT_UPDATED") {
            docTextRef.current = payload.content;
            setText(payload.content);
          }
        } catch (err) {
          console.error("Error processing message:", err);
        }
      };
    }

    connect();

    return () => {
      isCleanedUp = true;
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      if (socketRef.current) {
        socketRef.current.onclose = null;
        socketRef.current.close();
        socketRef.current = null;
      }
    };
  }, []);

  // 3. Document Switching Handler
  function handleSelectDocument(newId) {
    if (newId === activeId) return;

    if (activeId !== null) {
      sendWsMessage("LEAVE_DOCUMENT", { documentId: activeId });
    }

    const selectedDoc = documents.find((d) => d.id === newId);
    setActiveId(newId);
    activeIdRef.current = newId;
    updateUrl(roomCodeRef.current, newId);

    updateOtState("SYNCHRONIZED");
    updateRevision(selectedDoc ? selectedDoc.revision ?? 0 : 0);
    pendingOpsRef.current = null;
    bufferOpsRef.current = null;

    const initialContent = selectedDoc ? selectedDoc.content || "" : "";
    docTextRef.current = initialContent;
    setText(initialContent);

    if (roomCodeRef.current) {
      sendWsMessage("JOIN_DOCUMENT", {
        roomCode: roomCodeRef.current,
        documentId: newId,
        clientId: clientIdRef.current
      });
    }
  }

  // 4. Create New Document in Room
  async function handleCreateDocument(title) {
    if (!roomCodeRef.current) return;
    try {
      const res = await fetch(`${API_BASE}/api/rooms/${roomCodeRef.current}/documents`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-client-id": clientIdRef.current
        },
        body: JSON.stringify({ title, content: "" })
      });
      if (res.ok) {
        const newDoc = await res.json();
        setDocuments((prev) => (prev.some((d) => d.id === newDoc.id) ? prev : [...prev, newDoc]));
        handleSelectDocument(newDoc.id);
      }
    } catch (err) {
      console.error("Failed to create document:", err);
    }
  }

  // 5. Delete Document in Room
  async function handleDeleteDocument(id) {
    if (!roomCodeRef.current) return;
    try {
      const res = await fetch(`${API_BASE}/api/rooms/${roomCodeRef.current}/documents/${id}`, {
        method: "DELETE",
        headers: { "x-client-id": clientIdRef.current }
      });
      if (res.ok) {
        const remaining = documents.filter((d) => d.id !== id);
        setDocuments(remaining);
        if (id === activeId && remaining.length > 0) {
          handleSelectDocument(remaining[0].id);
        }
      }
    } catch (err) {
      console.error("Failed to delete document:", err);
    }
  }

  // 6. Local Edit Handler (OT Client State Machine)
  function handleTextChange(newText) {
    const cleanText = newText.replace(/\r\n/g, "\n");
    const oldText = docTextRef.current;
    if (cleanText === oldText) return;

    const ops = computeOperations(oldText, cleanText);
    if (ops.length === 0) return;

    docTextRef.current = cleanText;
    setText(cleanText);

    setDocuments((prev) =>
      prev.map((d) => (d.id === activeId ? { ...d, content: cleanText } : d))
    );

    if (stateRef.current === "SYNCHRONIZED") {
      updateOtState("AWAITING_CONFIRM");
      pendingOpsRef.current = ops;
      sendOperations(activeIdRef.current, revisionRef.current, ops);
    } else if (stateRef.current === "AWAITING_CONFIRM") {
      updateOtState("AWAITING_WITH_BUFFER");
      bufferOpsRef.current = ops;
    } else if (stateRef.current === "AWAITING_WITH_BUFFER") {
      bufferOpsRef.current = [...(bufferOpsRef.current || []), ...ops];
    }
  }

  async function handleFallbackJoin(e) {
    e.preventDefault();
    const cleaned = fallbackJoinCode.trim().toUpperCase();
    if (!cleaned) return;
    setIsLoadingRoom(true);
    setRoomError(null);
    try {
      await joinRoomByCode(cleaned);
      setFallbackJoinCode("");
    } catch (err) {
      setRoomError(err.message || "Room not found");
    } finally {
      setIsLoadingRoom(false);
    }
  }

  const activeDocument = documents.find((d) => d.id === activeId);

  if (isLoadingRoom && !roomCode) {
    return (
      <div className="room-state-screen">
        <div className="room-state-card">
          <h2>Setting up your room...</h2>
          <p className="modal-hint">Creating a collaborative workspace for you.</p>
        </div>
      </div>
    );
  }

  if (roomError && !roomCode) {
    return (
      <div className="room-state-screen">
        <div className="room-state-card">
          <h2>Couldn&apos;t open room</h2>
          <p className="inline-error">{roomError}</p>
          <button type="button" className="copy-btn full-width-btn" onClick={createNewRoom}>
            Create New Room
          </button>
          <form className="share-field-group" onSubmit={handleFallbackJoin}>
            <label className="share-label" htmlFor="fallback-join-input">
              Or join by room code
            </label>
            <div className="share-input-wrapper">
              <input
                id="fallback-join-input"
                type="text"
                className="share-input"
                placeholder="Enter 8-char code"
                value={fallbackJoinCode}
                onChange={(e) => setFallbackJoinCode(e.target.value.toUpperCase())}
                maxLength={16}
              />
              <button type="submit" className="copy-btn">
                Join
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <ActivityBar
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        activePanel={activePanel}
        onSelectPanel={setActivePanel}
        user={user}
        onOpenAuth={() => setIsAuthOpen(true)}
      />

      {activePanel === "history" ? (
        <HistoryPanel
          user={user}
          history={history}
          isLoading={isLoadingHistory}
          activeRoomCode={roomCode}
          onSelectRoom={handleSelectHistoryRoom}
          onRemoveRoom={handleRemoveHistoryRoom}
          onOpenAuth={() => setIsAuthOpen(true)}
          onLogout={handleLogout}
        />
      ) : (
        <Sidebar
          documents={documents}
          activeDocumentId={activeId}
          onSelectDocument={handleSelectDocument}
          onCreateDocument={handleCreateDocument}
          onDeleteDocument={handleDeleteDocument}
        />
      )}

      <main className="editor-workspace">
        <TabBar
          activeDocument={activeDocument}
          syncStatus={otStateName === "SYNCHRONIZED" ? "synced" : "syncing"}
          isConnected={isConnected}
          peerCount={peerCount}
          onOpenShare={() => setIsShareOpen(true)}
          isAiOpen={isAiOpen}
          onToggleAi={() => setIsAiOpen((open) => !open)}
        />

        <Editor
          text={text}
          onTextChange={handleTextChange}
          textareaRef={textareaRef}
          onCursorChange={setCursorInfo}
        />

        <StatusBar
          cursorInfo={cursorInfo}
          text={text}
          revision={revision}
          stateName={otStateName}
          isConnected={isConnected}
          peerCount={peerCount}
          onOpenShare={() => setIsShareOpen(true)}
        />
      </main>

      <AiChatPanel
        isOpen={isAiOpen}
        onClose={() => setIsAiOpen(false)}
        roomCode={roomCode}
        messages={aiMessages}
        onAsk={handleAskAi}
        onSelectDocument={handleSelectDocument}
      />

      <ShareModal
        isOpen={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        roomCode={roomCode}
        documentTitle={activeDocument ? activeDocument.title : ""}
        peerCount={peerCount}
        onJoinRoom={(code) => joinRoomByCode(code)}
      />

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        roomCode={roomCode}
        onAuthSuccess={handleAuthSuccess}
        apiBase={API_BASE}
      />
    </div>
  );
}

export default App;
