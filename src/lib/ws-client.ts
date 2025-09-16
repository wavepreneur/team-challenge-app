export type WSClientOptions = {
    url: string;
    onMessage: (data: unknown) => void;
    onOpen?: () => void;
    onClose?: () => void;
};

export function createWS({ url, onMessage, onOpen, onClose }: WSClientOptions) {
    const socket = new WebSocket(url);
    socket.addEventListener('open', () => onOpen?.());
    socket.addEventListener('close', () => onClose?.());
    socket.addEventListener('message', (ev) => {
        try {
            const data = JSON.parse((ev as MessageEvent).data as string);
            onMessage(data);
        } catch {
            // ignore
        }
    });
    return socket;
}
