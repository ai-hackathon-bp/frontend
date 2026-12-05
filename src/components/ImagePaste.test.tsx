import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import ImagePaste from "./ImagePaste";
afterEach(()=>{cleanup();vi.restoreAllMocks();});
function paste(files:File[]) {
  const event=new Event("paste",{bubbles:true,cancelable:true});
  Object.defineProperty(event,"clipboardData",{value:{items:files.map(file=>({kind:"file",type:file.type,getAsFile:()=>file}))}});
  act(()=>window.dispatchEvent(event));return event;
}
describe("clipboard image upload",()=>{
  it("accepts pasted image bytes and preserves ordinary text paste",()=>{
    const onImages=vi.fn();render(<ImagePaste onImages={onImages}/>);
    const file=new File(["actual image bytes"],"clipboard.png",{type:"image/png"});
    const event=paste([file]);expect(event.defaultPrevented).toBe(true);expect(onImages).toHaveBeenCalledWith([file]);
    const text=new Event("paste",{cancelable:true});window.dispatchEvent(text);expect(text.defaultPrevented).toBe(false);expect(onImages).toHaveBeenCalledTimes(1);
  });
  it("rejects oversize images and ignores events while an upload is busy",()=>{
    const onImages=vi.fn();const {rerender}=render(<ImagePaste onImages={onImages}/>);
    paste([new File([new Uint8Array(8*1024*1024+1)],"big.png",{type:"image/png"})]);
    expect(screen.getByRole("status")).toHaveTextContent("8 MB");expect(onImages).not.toHaveBeenCalled();
    rerender(<ImagePaste onImages={onImages} disabled/>);expect(paste([new File(["x"],"ok.png",{type:"image/png"})]).defaultPrevented).toBe(false);
  });
  it("supports multiple receipt images but one shopping-list image",()=>{
    const onImages=vi.fn();const files=[new File(["a"],"a.png",{type:"image/png"}),new File(["b"],"b.png",{type:"image/png"})];
    const {rerender}=render(<ImagePaste onImages={onImages}/>);paste(files);expect(onImages).toHaveBeenLastCalledWith([files[0]]);
    rerender(<ImagePaste onImages={onImages} multiple/>);paste(files);expect(onImages).toHaveBeenLastCalledWith(files);
  });
  it("offers keyboard fallback after browser clipboard permission failure",async()=>{
    Object.defineProperty(navigator,"clipboard",{configurable:true,value:{read:vi.fn().mockRejectedValue(new Error("denied"))}});
    const onImages=vi.fn();render(<ImagePaste onImages={onImages}/>);fireEvent.click(screen.getByRole("button",{name:"Paste an image"}));
    await waitFor(()=>expect(screen.getByRole("status")).toHaveTextContent("Ctrl+V"));
    paste([new File(["x"],"a.png",{type:"image/png"})]);expect(onImages).toHaveBeenCalledTimes(1);
  });
});
