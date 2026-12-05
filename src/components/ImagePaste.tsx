import { useEffect, useRef, useState } from "react";
import { ClipboardPaste } from "lucide-react";

export function imageError(file: File): string | null {
  return !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size === 0 || file.size > 8 * 1024 * 1024
    ? "Choose a JPG, PNG or WebP image smaller than 8 MB."
    : null;
}

/** Reads only on a user paste gesture or an explicit clipboard-button click. */
export default function ImagePaste({ onImages, disabled = false, multiple = false }: {
  onImages: (files: File[]) => void; disabled?: boolean; multiple?: boolean;
}) {
  const callback = useRef(onImages);
  callback.current = onImages;
  const [message, setMessage] = useState("");
  const [reading, setReading] = useState(false);
  const readingRef = useRef(false);
  function accept(files: File[]) {
    if (!files.length) { setMessage("Copy an image, then paste it here with Ctrl+V or ⌘V."); return; }
    const selected = multiple ? files : files.slice(0, 1);
    const error = selected.map(imageError).find(Boolean);
    if (error) { setMessage(error); return; }
    setMessage("");
    callback.current(selected);
  }
  const acceptRef = useRef(accept);
  acceptRef.current = accept;
  useEffect(() => {
    function paste(event: ClipboardEvent) {
      if (disabled || readingRef.current) return;
      const files = Array.from(event.clipboardData?.items || [])
        .filter(item => item.kind === "file" && item.type.startsWith("image/"))
        .map(item => item.getAsFile()).filter((file): file is File => !!file);
      if (!files.length) return; // Normal text pasting keeps its native behavior.
      event.preventDefault();
      acceptRef.current(files);
    }
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  }, [disabled]);
  async function read() {
    if (!navigator.clipboard?.read) {
      setMessage("Use Ctrl+V or ⌘V to paste an image. This browser does not support the clipboard button.");
      return;
    }
    readingRef.current = true;
    setReading(true);
    try {
      const items = await navigator.clipboard.read();
      const files: File[] = [];
      for (const item of items) {
        const type = item.types.find(type => ["image/png", "image/jpeg", "image/webp"].includes(type));
        if (type) files.push(new File([await item.getType(type)], `pasted-image-${files.length + 1}.${type.split("/")[1]}`, { type }));
      }
      accept(files);
    } catch { setMessage("Clipboard access was unavailable. Use Ctrl+V or ⌘V, or upload the image."); }
    finally { readingRef.current = false; setReading(false); }
  }
  return <div className="image-paste">
    <button type="button" className="button secondary" disabled={disabled || reading} onClick={read}>
      <ClipboardPaste size={18} /> {reading ? "Reading clipboard…" : "Paste an image"}
    </button>
    <p className="fine">Or press Ctrl+V / ⌘V on this page.</p>
    {message && <p role="status" className="fine">{message}</p>}
  </div>;
}
