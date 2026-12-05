import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  Camera,
  Upload,
  ArrowRight,
  Check,
  ShoppingBasket,
} from "lucide-react";
import { api } from "../../api/client";
import type { ShoppingList } from "../../types";
import { ErrorState, Loading } from "../../components/ui";
import ImagePaste, { imageError } from "../../components/ImagePaste";
export default function Capture({
  demo,
  localAi = false,
  cloudAi = false,
}: {
  demo: boolean;
  localAi?: boolean;
  cloudAi?: boolean;
}) {
  const nav = useNavigate(),
    qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null),
    camera = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null),
    [preview, setPreview] = useState(""),
    [text, setText] = useState(
      () => sessionStorage.getItem("basket-draft") || "",
    ),
    [manual, setManual] = useState(false),
    [error, setError] = useState<unknown>(null);
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const create = useMutation({
    mutationFn: async ({
      image,
      example,
    }: {
      image?: File;
      example?: boolean;
    }) => {
      if (image) {
        const form = new FormData();
        form.append("file", image);
        return api<ShoppingList>("/shopping-lists/scan", "POST", form);
      }
      return api<ShoppingList>(
        "/shopping-lists",
        "POST",
        example ? { fixture: "shopping-list" } : { text },
      );
    },
    onSuccess: (list) => {
      qc.setQueryData(["list", String(list.id)], list);
      qc.invalidateQueries({ queryKey: ["lists"] });
      nav("/shopping/" + list.id + "/review", {
        state: { warning: list.extraction?.warning },
      });
    },
  });
  function select(f?: File) {
    if (!f || create.isPending) return;
    setError(null);
    const invalid = imageError(f);
    if (invalid) { setError(new Error(invalid)); return; }
    setFile(f);
    create.mutate({ image: f });
  }
  return (
    <div className="capture-page">
      <div className="intro-kicker">
        <span /> A little less spending. A little more you.
      </div>
      <h1>
        Upload your
        <br />
        <em>shopping list.</em>
      </h1>
      <p className="intro-description">
        Take a photo of your list and find the best place to shop near you.
      </p>
      <div
        className="upload-zone consumer-upload"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (!create.isPending) select(e.dataTransfer.files[0]);
        }}
      >
        {preview ? (
          <img
            className="upload-preview"
            src={preview}
            alt="Your shopping list"
          />
        ) : (
          <div className="list-illustration" aria-hidden="true">
            <ShoppingBasket className="basket-seal" />
            <div className="paper-line">
              <Check /> Milk
            </div>
            <div className="paper-line">
              <Check /> Fresh bread
            </div>
            <div className="paper-line">
              <Check /> Something good
            </div>
            <span className="paper-caption">Your everyday, sorted.</span>
          </div>
        )}
        {create.isPending ? (
          <Loading
            label={
              file ? "Reading your shopping list…" : "Preparing your basket…"
            }
          />
        ) : (
          <>
            <button
              className="button wide"
              onClick={() => camera.current?.click()}
            >
              <Camera size={20} />
              Take a photo
            </button>
            <button
              className="button secondary wide"
              onClick={() => input.current?.click()}
            >
              <Upload size={19} />
              {file ? "Replace image" : "Upload an image"}
            </button>
          </>
        )}
        <input
          ref={input}
          hidden
          type="file"
          aria-label="Upload shopping list"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => select(e.target.files?.[0])}
        />
        <input
          ref={camera}
          hidden
          type="file"
          aria-label="Take a photo of your shopping list"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          onChange={(e) => select(e.target.files?.[0])}
        />
        <ImagePaste disabled={create.isPending} onImages={images => select(images[0])} />
        <p className="fine">
          JPG, PNG or WebP · up to 8 MB
          <span className="desktop-drop"> · or drop it here</span>
        </p>
      </div>
      {(error || create.error) && (
        <ErrorState
          error={error || create.error}
          retry={() =>
            file ? create.mutate({ image: file }) : create.mutate({})
          }
        />
      )}
      <button
        className="text-link manual-toggle"
        onClick={() => setManual(!manual)}
      >
        Type your list instead <ArrowRight size={17} />
      </button>
      {manual && (
        <form
          className="panel manual-entry"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate({});
          }}
        >
          <label>
            Your shopping list
            <textarea
              autoFocus
              aria-label="Shopping list text"
              rows={5}
              value={text}
              placeholder={"2 bottles of cola\n1 L milk\n10 eggs\nBread"}
              onChange={(e) => {
                setText(e.target.value);
                sessionStorage.setItem("basket-draft", e.target.value);
              }}
            />
          </label>
          <button
            className="button wide"
            disabled={!text.trim() || create.isPending}
          >
            Review my list
          </button>
        </form>
      )}
      <div className="capture-bottom">
        <p>
          <Check size={16} />
          No account needed. Just your shopping list.
        </p>
        {demo && (
          <button
            className="text-link"
            disabled={create.isPending}
            onClick={() => create.mutate({ example: true })}
          >
            Try an example <ArrowRight size={15} />
          </button>
        )}
      </div>
      <p className="demo-caption">
        {cloudAi ? "Images and list text are sent to DeepSeek through OpenRouter. Relevant saved preferences guide personalized product matches. Review every result; examples remain synthetic." : localAi
          ? "Photos are read by AI on this computer. The first scan may take up to 3 minutes; review every result. The example button uses a fixed sample."
          : "Demo extraction: example images use a fixed list. Other photos stay editable for manual entry."}
      </p>
    </div>
  );
}
