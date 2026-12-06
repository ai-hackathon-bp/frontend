import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearchParams, useParams, Link } from "react-router-dom";
import { ReceiptText, Upload, Camera } from "lucide-react";
import { api } from "../../api/client";
import type { Receipt } from "../../types";
import { PageTitle, Notice, ErrorState, Loading } from "../../components/ui";
import ImagePaste, { imageError } from "../../components/ImagePaste";
export default function ReceiptUpload({demo, localAi = false, cloudAi = false}: {demo:boolean;localAi?:boolean;cloudAi?:boolean}) {
  const [params] = useSearchParams();
  const { sessionId } = useParams();
  const input = useRef<HTMLInputElement>(null), camera = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]), [inputError, setInputError] = useState("");
  const [saved, setSaved] = useState<Receipt[]>([]), [progress, setProgress] = useState(0);
  const nav = useNavigate(), qc = useQueryClient();
  const scan = useMutation({
    mutationFn: async ({images = [], fixture}: {images?:File[];fixture?:string}) => {
      const results: Receipt[] = [];
      setSaved([]); setProgress(0);
      const queue = fixture ? [null] : images;
      for (const file of queue) {
        const form = new FormData();
        if (file) form.append("file", file);
        if (fixture && fixture !== "manual") form.append("fixture", fixture);
        if (sessionId || params.get("sessionId")) form.append("sessionId", sessionId || params.get("sessionId")!);
        const receipt = await api<Receipt>(fixture === "manual" ? "/receipts/scan" : "/receipts/ingest", "POST", form);
        results.push(receipt);
        qc.setQueryData(["receipt", String(receipt.id)], receipt);
        setSaved([...results]); setProgress(results.length);
      }
      return results;
    },
    onSuccess: rs => {
      if (rs.length) nav(`/receipts/${rs[0].id}`, {state: {duplicate: rs[0].duplicate, more: rs.length - 1}});
    },
    onSettled: () => {
      for (const key of ["receipts", "twin", "profile", "notifications", "sessions"])
        qc.invalidateQueries({queryKey: [key]});
    },
  });
  function select(incoming: File[]) {
    if (scan.isPending || !incoming.length) return;
    const invalid = incoming.map(imageError).find(Boolean);
    if (invalid) {setInputError(invalid); return;}
    if (incoming.length > 10) {setInputError("Add up to 10 receipt images at a time.");return;}
    setInputError("");setFiles(incoming);scan.mutate({images:incoming});
  }
  return <div className="narrow">
    <PageTitle title="Add your receipt."/>
    <div className="upload-zone">
      <span className="scan-icon"><ReceiptText size={45} strokeWidth={1.3}/></span>
      <h2>Upload. Your twin learns.</h2>
      <input ref={input} hidden type="file" multiple accept="image/jpeg,image/png,image/webp" aria-label="Upload receipt images" disabled={scan.isPending} onChange={e=>select(Array.from(e.target.files || []))}/>
      <input ref={camera} hidden type="file" accept="image/*" capture="environment" disabled={scan.isPending} onChange={e=>select(Array.from(e.target.files || []))}/>
      <div className="actions">
        <button className="button" disabled={scan.isPending} onClick={()=>camera.current?.click()}><Camera size={19}/>Scan your receipt</button>
        <button className="button secondary" disabled={scan.isPending} onClick={()=>input.current?.click()}><Upload size={19}/>Upload a receipt</button>
      </div>
      <ImagePaste multiple disabled={scan.isPending} onImages={select}/>
      {inputError && <p role="alert" className="error">{inputError}</p>}
      <p className="fine">JPG, PNG, WebP · up to 8 MB each · saved automatically</p>
    </div>
    {scan.isPending && <Loading label={files.length>1 ? `Processing receipts · ${progress}/${files.length} saved` : "Reading and saving your receipt…"}/>}
    {scan.error && <>
      <ErrorState error={scan.error} retry={files.length ? ()=>scan.mutate({images:files}) : undefined}/>
      {saved.length>0 && <Notice>{saved.length} receipts already saved. <Link to="/receipts">View receipts</Link></Notice>}
    </>}
    <p className="fine">{cloudAi ? "AI processing via DeepSeek / OpenRouter." : localAi ? "AI processing on your server." : "Demo extraction. Unrecognized images require manual entry."} Unmatched items stay in your receipt.</p>
    <button className="text-link" disabled={scan.isPending} onClick={()=>scan.mutate({fixture:"manual"})}>Enter a receipt manually</button>
    {demo && <section className="panel demo-receipts"><h3>Try the learning loop</h3><div className="actions">{[1,2,3].map(n=><button key={n} className="button secondary" disabled={scan.isPending} onClick={()=>{setFiles([]);scan.mutate({fixture:`pepsi-${n}`});}}>Demo Pepsi receipt {n}</button>)}</div><p className="fine">Synthetic examples · duplicates never count twice.</p></section>}
    <Link className="text-link skip-receipt" to="/">Skip for now</Link>
  </div>;
}
