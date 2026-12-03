"use client";
import { useState, type FormEvent } from "react";
import Image from "next/image";
import { Copy, ExternalLink, FileText, Image as Photo, Plus, Search, Trash2, Video } from "lucide-react";
import { api, errorMessage, useResource } from "@/components/portal/api";
import type { MediaAsset } from "./content-model";
import { dateLabel, hasPermission, humanize, type ConsoleUser } from "./model";
import { Dialog, Empty, Feedback, Heading, Panel, ResourceState } from "./primitives";

const fileTypes = "image/jpeg,image/png,image/webp,image/gif,image/avif,application/pdf";
const kinds = ["image","document","video"] as const;

function safeLocalUrl(value?: string | null): string | undefined {
  return value?.startsWith("/api/media/files/") ? value : undefined;
}
function safeVideoUrl(value?: string | null): string | undefined {
  if (!value) return;
  try {
    const url=new URL(value);
    if (url.protocol==="https:") return url.toString();
  } catch { /* Only an approved URL is used in a link. */ }
}
function readableBytes(value?: number) {
  if (!value) return "";
  return value >= 1024*1024 ? `${(value/(1024*1024)).toFixed(1)} MB` : `${Math.max(1,Math.round(value/1024))} KB`;
}
async function transfer(path: string, form: FormData) {
  const result = await fetch(path,{method:"POST",body:form,credentials:"same-origin",cache:"no-store"});
  const data = await result.json().catch(() => null);
  if (!result.ok) {
    if (result.status===401) window.dispatchEvent(new Event("alderwick-session-expired"));
    throw new Error(data?.error || "The file could not be saved.");
  }
  return data as {item:MediaAsset};
}
function MediaEditor({asset,replace,close,saved}: {asset?: MediaAsset; replace?:boolean; close: () => void; saved: () => void}) {
  const [mode,setMode] = useState<"file"|"video">(asset?.type==="video" ? "video" : "file");
  const [file,setFile] = useState<File | null>(null);
  const [video,setVideo] = useState(asset?.videoUrl || "");
  const [alt,setAlt] = useState(asset?.alt || "");
  const [category,setCategory] = useState(asset?.category || "");
  const [busy,setBusy] = useState(false);
  const [problem,setProblem] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setProblem(""); setBusy(true);
    try {
      if (asset && !replace) {
        await api("/api/media/"+asset.id,"PATCH",{alt,category,...(asset.type==="video" ? {videoUrl:video} : {})});
      } else if (!asset && mode==="video") {
        await api("/api/media","POST",{videoUrl:video,alt,category});
      } else {
        if (!file) throw new Error("Choose a file to upload.");
        const data=new FormData();
        data.set("file",file);
        if (!replace) {data.set("alt",alt);data.set("category",category);}
        await transfer(asset ? "/api/media/"+asset.id : "/api/media",data);
      }
      saved();
    } catch (issue) {setProblem(errorMessage(issue));}
    finally {setBusy(false);}
  }
  const title = replace ? "Replace file" : asset ? "Edit media details" : "Add media";
  return <Dialog title={title} onClose={close} busy={busy}>
    <form className="ad-form" onSubmit={submit}>
      {!asset && <label>Media type<select value={mode} onChange={event => setMode(event.target.value as typeof mode)}><option value="file">Image or PDF</option><option value="video">Video link</option></select></label>}
      {replace || (!asset && mode==="file") ? <label>File<input type="file" required accept={fileTypes} onChange={event => setFile(event.target.files?.[0] || null)}/></label> : null}
      {replace && <p className="ad-help">Replacement keeps the existing file URL and changes the file wherever it is reused.</p>}
      {!replace && <>
        {mode==="video" && <label>Video URL<input type="url" required maxLength={2000} value={video} onChange={event => setVideo(event.target.value)}/></label>}
        <label>Alt text or description<input maxLength={240} value={alt} onChange={event => setAlt(event.target.value)}/></label>
        <label>Category<input maxLength={80} value={category} placeholder="Campus, admissions, or documents" onChange={event => setCategory(event.target.value)}/></label>
      </>}
      <Feedback error>{problem}</Feedback><button type="submit" className="ad-button" disabled={busy}>{busy ? "Saving…" : replace ? "Replace file" : asset ? "Save details" : "Add media"}</button>
    </form>
  </Dialog>;
}
function AssetPreview({asset,close}: {asset: MediaAsset;close:()=>void}) {
  const url = asset.type === "video" ? safeVideoUrl(asset.videoUrl) : safeLocalUrl(asset.url);
  return <Dialog title={asset.filename} onClose={close}>
    <div className="ad-media-preview">
      {url && asset.type==="image" && <Image src={url} width={720} height={480} alt={asset.alt || asset.filename} className="ad-preview-image" unoptimized/>}
      {url && asset.type==="document" && <object data={url} type={asset.mimeType || "application/pdf"} aria-label={"Preview "+asset.filename} className="ad-document-preview"/>}
      {asset.alt && <p>{asset.alt}</p>}
      <p className="ad-help">{humanize(asset.type)} {asset.category ? " · " + asset.category : ""} {asset.size ? " · " + readableBytes(asset.size) : ""}</p>
      {url ? <a className="ad-button ad-secondary" href={url} target="_blank" rel="noopener noreferrer">Open {asset.type==="video" ? "video" : "file"} <ExternalLink size={15}/></a> : <Empty>A preview URL is unavailable for this asset.</Empty>}
    </div>
  </Dialog>;
}
function DeleteMedia({asset,close,saved}: {asset:MediaAsset;close:()=>void;saved:()=>void}) {
  const [busy,setBusy] = useState(false);
  const [problem,setProblem] = useState("");
  async function remove() {
    setBusy(true); setProblem("");
    try {await api("/api/media/"+asset.id,"DELETE"); saved();}
    catch (issue) {setProblem(errorMessage(issue)); setBusy(false);}
  }
  return <Dialog title="Delete media from the library" onClose={close} busy={busy}>
    <p>Delete <strong>{asset.filename}</strong> from the library?</p>
    <Feedback error>{problem}</Feedback><button type="button" className="ad-button ad-danger-button" disabled={busy} onClick={remove}>{busy ? "Deleting…" : "Delete media"}</button>
  </Dialog>;
}
function AssetImage({asset}: {asset:MediaAsset}) {
  const url = safeLocalUrl(asset.url);
  if (asset.type==="image" && url) return <Image src={url} alt="" width={400} height={200} className="ad-asset-image" unoptimized/>;
  const Icon = asset.type==="video" ? Video : asset.type==="image" ? Photo : FileText;
  return <div className="ad-asset-image ad-asset-icon"><Icon size={27}/></div>;
}

type MediaPanel = {type:"new"} | {type:"edit"|"replace"|"preview"|"remove";asset:MediaAsset};
export function MediaLibrary({user,create = false}: {user: ConsoleUser;create?:boolean}) {
  const canManage=hasPermission(user,"media.manage");
  const [panel,setPanel] = useState<MediaPanel | null>(() => create && canManage ? {type:"new"} : null);
  const [type,setType] = useState("");
  const [query,setQuery] = useState("");
  const [notice,setNotice] = useState("");
  const [error,setError] = useState("");
  const resource = useResource<{items:MediaAsset[]}>("/api/media");
  const hits=resource.data?.items.filter(item => (!type || item.type===type) &&
    `${item.filename} ${item.alt || ""} ${item.category || ""}`.toLowerCase().includes(query.toLowerCase().trim()));
  async function copy(asset: MediaAsset) {
    setError("");setNotice("");
    try {
      const value=asset.type==="video" ? safeVideoUrl(asset.videoUrl) : safeLocalUrl(asset.url);
      if (!value) throw new Error("No reusable URL is available.");
      await navigator.clipboard.writeText(value);
      setNotice("Media URL copied.");
    } catch (issue) {setError(errorMessage(issue));}
  }
  function saved(message:string) {setPanel(null);setNotice(message);resource.refresh();}
  return <>
    <Heading title="Media library" subtitle="Upload and reuse website images, PDF documents, and video links." action={canManage && <button type="button" className="ad-button" onClick={() => setPanel({type:"new"})}><Plus size={16}/> Add media</button>}/>
    <Feedback>{notice}</Feedback><Feedback error>{error}</Feedback>
    <ResourceState {...resource} retry={resource.refresh}/>
    {hits && <Panel title="Library files" action={<span className="ad-count">{hits.length.toLocaleString()} shown</span>}>
      <div className="ad-filters"><label className="ad-search"><Search size={17}/><input type="search" aria-label="Search media" placeholder="Filename, alt text, or category" value={query} onChange={event => setQuery(event.target.value)}/></label>
        <label>Type<select value={type} onChange={event => setType(event.target.value)}><option value="">All types</option>{kinds.map(kind => <option key={kind} value={kind}>{humanize(kind)}</option>)}</select></label></div>
      {hits.length ? <div className="ad-media-grid">{hits.map(asset => <article className="ad-asset" key={asset.id}>
        <button type="button" className="ad-asset-preview" aria-label={"Preview "+asset.filename} onClick={() => setPanel({type:"preview",asset})}><AssetImage asset={asset}/></button>
        <div className="ad-asset-info"><h3>{asset.filename}</h3><p>{humanize(asset.type)}{asset.category ? " · "+asset.category : ""}{asset.size ? " · "+readableBytes(asset.size) : ""}</p>
          <p className="ad-help">{dateLabel(asset.updatedAt || asset.createdAt)}</p>
          <div className="ad-row-actions ad-wrap-row">
            <button type="button" className="ad-button ad-secondary" onClick={() => copy(asset)}><Copy size={14}/> Copy URL</button>
            {canManage && <button type="button" className="ad-button ad-secondary" onClick={() => setPanel({type:"edit",asset})}>Edit</button>}
            {canManage && asset.type!=="video" && <button type="button" className="ad-button ad-secondary" onClick={() => setPanel({type:"replace",asset})}>Replace</button>}
            {canManage && <button type="button" className="ad-icon ad-danger" aria-label={"Delete "+asset.filename} onClick={() => setPanel({type:"remove",asset})}><Trash2 size={16}/></button>}
          </div>
        </div>
      </article>)}</div> : <Empty>No media matches the search.</Empty>}
    </Panel>}
    {panel?.type==="new" && <MediaEditor close={() => setPanel(null)} saved={() => saved("Media added.")}/>}
    {(panel?.type==="edit" || panel?.type==="replace") && <MediaEditor asset={panel.asset} replace={panel.type==="replace"} close={() => setPanel(null)} saved={() => saved("Media saved.")}/>}
    {panel?.type==="preview" && <AssetPreview asset={panel.asset} close={() => setPanel(null)}/>}
    {panel?.type==="remove" && <DeleteMedia asset={panel.asset} close={() => setPanel(null)} saved={() => saved("Media deleted.")}/>}
  </>;
}

