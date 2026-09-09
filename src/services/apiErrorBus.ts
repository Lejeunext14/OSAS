type ApiErrorListener = (message: string) => void;
type SessionExpiredListener = () => void;

const listeners = new Set<ApiErrorListener>();
const sessionListeners = new Set<SessionExpiredListener>();

export function onApiRequestError(listener: ApiErrorListener): () => void {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}

export function emitApiRequestError(message: string): void {
	listeners.forEach((listener) => listener(message));
}

export function onSessionExpired(listener: SessionExpiredListener): () => void {
	sessionListeners.add(listener);
	return () => {
		sessionListeners.delete(listener);
	};
}

export function emitSessionExpired(): void {
	sessionListeners.forEach((listener) => listener());
}