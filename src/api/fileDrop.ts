import { getCurrentWebview } from "@tauri-apps/api/webview";

interface FileDragHandlers {
  onOver: (isOver: boolean) => void;
  onDrop: (paths: string[]) => void;
}

// Files dragged in from outside the app. The webview reports their paths, which the page's own
// drag events cannot. Returns a function that stops listening.
export function onFileDrag({ onOver, onDrop }: FileDragHandlers): () => void {
  let stopped = false;
  let unlisten: (() => void) | undefined;

  const listen = async () => {
    const stop = await getCurrentWebview().onDragDropEvent(({ payload }) => {
      if (payload.type === "enter") onOver(payload.paths.length > 0);
      else if (payload.type === "leave") onOver(false);
      else if (payload.type === "drop") {
        onOver(false);
        onDrop(payload.paths);
      }
    });
    if (stopped) stop();
    else unlisten = stop;
  };
  // Without the desktop shell there is nothing to listen to; choosing a file still works.
  listen().catch(() => undefined);

  return () => {
    stopped = true;
    unlisten?.();
  };
}
