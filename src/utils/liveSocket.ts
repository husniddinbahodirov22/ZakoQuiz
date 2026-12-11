import { ClientWsMessage, ServerWsMessage } from "../types/realtime";

export class LiveQuizSocket {
  private ws: WebSocket | null = null;
  private queue: ClientWsMessage[] = [];
  private intentionalClose = false;
  private reconnectTimer: number | null = null;

  private onMessageCb: (msg: ServerWsMessage) => void;
  private onOpenCb?: () => void;
  private onDisconnectCb?: () => void;

  constructor(
    onMessage: (msg: ServerWsMessage) => void,
    onOpen?: () => void,
    onDisconnect?: () => void
  ) {
    this.onMessageCb = onMessage;
    this.onOpenCb = onOpen;
    this.onDisconnectCb = onDisconnect;
    this.connect();
  }

  private connect() {
    if (this.intentionalClose) return;
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const url = `${protocol}//${window.location.host}/ws`;
    const socket = new WebSocket(url);
    this.ws = socket;

    socket.onopen = () => {
      while (this.queue.length > 0 && socket.readyState === WebSocket.OPEN) {
        const next = this.queue.shift()!;
        socket.send(JSON.stringify(next));
      }
      this.onOpenCb?.();
    };

    socket.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data) as ServerWsMessage;
        this.onMessageCb(parsed);
      } catch {
        // Ignore malformed packets
      }
    };

    socket.onclose = () => {
      if (this.intentionalClose) return;
      this.onDisconnectCb?.();
      this.reconnectTimer = window.setTimeout(() => {
        this.connect();
      }, 1500);
    };
  }

  send(msg: ClientWsMessage) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else {
      this.queue.push(msg);
    }
  }

  close() {
    this.intentionalClose = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }
}
