import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  useNavigate,
  useSearchParams,
  useParams,
  Link,
} from "react-router-dom";
import { ReceiptText, Upload, Camera } from "lucide-react";
import { api } from "../../api/client";
import type { Receipt } from "../../types";
import { PageTitle, Notice, ErrorState } from "../../components/ui";
import ImagePaste, { imageError } from "../../components/ImagePaste";
export default function ReceiptUpload({
  demo,
  localAi = false,
  cloudAi = false,
}: {
  demo: boolean;
  localAi?: boolean;
  cloudAi?: boolean;
}) {
  const [params] = useSearchParams();
  const { sessionId } = useParams();
  const input = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [inputError, setInputError] = useState("");
  const nav = useNavigate();
  const qc = useQueryClient();
  const scan = useMutation({
    mutationFn: async (fixture?: string) => {
      const results: Receipt[] = [];
      const queue = fixture ? [null] : files.length ? files : [null];
      for (const file of queue) {
        const form = new FormData();
        if (file) form.append("file", file);
        if (fixture && fixture !== "manual") form.append("fixture", fixture);
        if (sessionId || params.get("sessionId"))
          form.append("sessionId", sessionId || params.get("sessionId")!);
        results.push(await api<Receipt>("/receipts/scan", "POST", form));
      }
      return results;
    },
    onSuccess: (rs) => {
      qc.invalidateQueries({ queryKey: ["receipts"] });
      for (const r of rs) qc.setQueryData(["receipt", String(r.id)], r);
      nav(`/receipts/${rs[0].id}`, {
        state: { duplicate: rs[0].duplicate, more: rs.length - 1 },
      });
    },
  });
  function select(incoming: File[], append = false) {
    if (scan.isPending) return;
    const invalid = incoming.map(imageError).find(Boolean);
    if (invalid) { setInputError(invalid); return; }
    if ((append ? files.length : 0) + incoming.length > 10) { setInputError("Add up to 10 receipt images at a time."); return; }
    setInputError("");
    setFiles(previous => append ? [...previous, ...incoming] : incoming);
  }
  return (
    <div className="narrow">
      <PageTitle
        eyebrow={
          params.has("historical")
            ? "A HEAD START FOR YOUR TWIN"
            : "THE SHOPPING LOOP, COMPLETE"
        }
        title="Make your next shop even smarter"
      >
        Upload your receipt so we can learn what you actually bought.
      </PageTitle>
      <div className="upload-zone">
        <span className="scan-icon">
          <ReceiptText size={45} strokeWidth={1.3} />
        </span>
        <h2>
          {files.length
            ? `${files.length} receipt image${files.length > 1 ? "s" : ""} ready`
            : "Add your shopping receipt"}
        </h2>
        <p className="muted">
          A clear photo works best. Every line stays editable.
        </p>
        <input
          ref={input}
          hidden
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          aria-label="Upload receipt images"
          onChange={(e) => select(Array.from(e.target.files || []))}
        />
        <input
          ref={camera}
          hidden
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => select(Array.from(e.target.files || []))}
        />
        <div className="actions">
          <button className="button" onClick={() => camera.current?.click()}>
            <Camera size={19} />
            Scan your receipt
          </button>
          <button
            className="button secondary"
            onClick={() => input.current?.click()}
          >
            <Upload size={19} />
            Upload a receipt
          </button>
        </div>
        <ImagePaste multiple disabled={scan.isPending} onImages={images => select(images, true)} />
        {inputError && <p role="alert" className="error">{inputError}</p>}
        {files.map((f, i) => (
          <p key={i} className="fine">
            {f.name} <button type="button" className="text-link" disabled={scan.isPending} onClick={() => setFiles(current => current.filter((_, index) => index !== i))}>Remove image {i + 1}</button>
          </p>
        ))}
        {files.length > 0 && (
          <button
            className="button dark"
            disabled={scan.isPending}
            onClick={() => scan.mutate(undefined)}
          >
            Review uploaded receipts
          </button>
        )}
        <p className="fine">
          JPG, PNG, WebP · up to 8 MB each · stored privately
        </p>
      </div>
      <Notice>
        {cloudAi ? "Receipt images are sent to DeepSeek through OpenRouter. Check amounts and catalog matches before confirming; only confirmed purchases update your preferences." : localAi
          ? "Receipt photos are read locally on this computer. Processing may take up to 3 minutes per image. Check all amounts and choose matching catalog products before confirming. Demo buttons create synthetic purchases."
          : "Receipt extraction is mocked. Arbitrary images are not interpreted; enter their details manually. Demo buttons create synthetic purchases."}
      </Notice>
      <button
        className="text-link"
        disabled={scan.isPending}
        onClick={() => {
          scan.mutate("manual");
        }}
      >
        Enter a receipt manually
      </button>
      {demo && (
        <section className="panel demo-receipts">
          <p className="eyebrow">TRY THE LEARNING LOOP</p>
          <h3>A new favorite, one receipt at a time.</h3>
          <p className="muted">
            Confirm these three distinct Pepsi Max receipts. Only distinct,
            confirmed purchases influence your preferences.
          </p>
          <div className="actions">
            {[1, 2, 3].map((n) => (
              <button
                key={n}
                className="button secondary"
                disabled={scan.isPending}
                onClick={() => scan.mutate(`pepsi-${n}`)}
              >
                Demo Pepsi receipt {n}
              </button>
            ))}
          </div>
          <p className="fine">
            Repeated use of the same fixture is deduplicated and cannot teach
            your twin twice.
          </p>
        </section>
      )}
      <Link className="text-link skip-receipt" to="/">
        Skip for now
      </Link>
      {scan.isPending && (
        <p role="status">
          Reading your receipt with AI. Please keep this page open…
        </p>
      )}
      {scan.error && <ErrorState error={scan.error} />}
    </div>
  );
}
