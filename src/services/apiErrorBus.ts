type ApiErrorListener = (message: string) => void;

const listeners = new Set<ApiErrorListener>();

export function onApiRequestError(listener: ApiErrorListener): () => void {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}

export function emitApiRequestError(message: string): void {
	listeners.forEach((listener) => listener(message));
}