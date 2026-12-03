"use client";
import { useState, type FormEvent } from "react";
import Image from "next/image";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { api, errorMessage, useResource } from "@/components/portal/api";
import { sections } from "@/components/explore/sections";
import { publicImagePath } from "@/content/editorial";
import { commonFields, presets, typeFields, type Block, type BlockType, type Content, type MediaAsset, type Seo } from "./content-model";
import { dateLabel, hasPermission, humanize, type ConsoleUser } from "./model";
import { Dialog, Feedback, Panel, ResourceState } from "./primitives";

type Entry = Pick<Content,"title"|"slug"|"description"|"body"|"kind"|"meta">;
const blockTypes = ["paragraph","heading","quote","bulleted-list","ordered-list"] as const;
const fixedKeys = new Set(["section","homepage"]);
const initial: Entry = {title:"",slug:"",description:"",body:"",kind:"article",meta:{section:"about"}};

function blockHasItems(type: BlockType) {
  return type === "bulleted-list" || type === "ordered-list";
}
function readMetadata(text: string) {
  const data: unknown = JSON.parse(text || "{}");
  if (!data || typeof data !== "object" || Array.isArray(data) || Object.values(data).some(value => typeof value !== "string")) {
    throw new Error("Additional metadata must be an object with text values.");
  }
  return data as Record<string,string>;
}
function writeDocument(raw: string | undefined, asset: MediaAsset) {
  const href = asset.url;
  if (!href) return raw || "[]";
  let rows: unknown = [];
  try {rows = JSON.parse(raw || "[]");} catch { /* Start a new attachment list. */ }
  const current = Array.isArray(rows) ? rows : [];
  if (current.some(entry => entry?.href === href)) return JSON.stringify(current);
  return JSON.stringify([...current,{label:asset.alt || asset.filename,href}]);
}

export function RichView({blocks,body}: {blocks?: Block[]; body: string}) {
  return <article className="ad-rich-view">{blocks?.length ? blocks.map((block,index) => {
    if (block.type === "heading") return <h3 key={index}>{block.text}</h3>;
    if (block.type === "quote") return <blockquote key={index}>{block.text}</blockquote>;
    if (blockHasItems(block.type)) {
      const Tag = block.type === "ordered-list" ? "ol" : "ul";
      return <Tag key={index}>{block.items?.map((item,i) => <li key={i}>{item}</li>)}</Tag>;
    }
    return <p key={index}>{block.text}</p>;
  }) : <p>{body}</p>}</article>;
}

export function PreviewImage({meta}: {meta: Record<string,string>}) {
  return publicImagePath(meta.image) ?
    <Image className="ad-preview-image" src={meta.image} alt={meta.imageAlt || ""} width={720} height={480} unoptimized/> : null;
}

function RichEditor({blocks,setBlocks}: {blocks: Block[]; setBlocks: (value: Block[]) => void}) {
  function change(index: number,value: Block) {setBlocks(blocks.map((block,i) => i===index ? value : block));}
  function move(index: number, step: number) {
    const next = index+step;
    if (!blocks[next]) return;
    const reordered = [...blocks];
    [reordered[index],reordered[next]] = [reordered[next],reordered[index]];
    setBlocks(reordered);
  }
  return <section className="ad-form" aria-label="Rich text editor">
    <h3>Rich text blocks</h3>
    <p className="ad-help">Add headings, paragraphs, quotes, and lists. The plain body is used for search and as a text fallback.</p>
    {blocks.map((block,index) => <div className="ad-editor-block" key={index}>
      <div className="ad-block-tools">
        <label>Block type<select value={block.type} onChange={event => {
          const type=event.target.value as BlockType;
          change(index,{type,text:block.text || block.items?.join("\n") || "",items:block.items || block.text?.split("\n") || []});
        }}>{blockTypes.map(type => <option key={type} value={type}>{humanize(type)}</option>)}</select></label>
        <div className="ad-row-actions"><button type="button" className="ad-icon" disabled={index===0} onClick={() => move(index,-1)} aria-label={`Move block ${index+1} up`}><ArrowUp size={16}/></button>
          <button type="button" className="ad-icon" disabled={index===blocks.length-1} onClick={() => move(index,1)} aria-label={`Move block ${index+1} down`}><ArrowDown size={16}/></button>
          <button type="button" className="ad-icon ad-danger" onClick={() => setBlocks(blocks.filter((_,i) => i!==index))} aria-label={`Remove block ${index+1}`}><Trash2 size={16}/></button>
        </div>
      </div>
      <label>{blockHasItems(block.type) ? "List items, one per line" : "Text"}
        <textarea value={blockHasItems(block.type) ? block.items?.join("\n") || "" : block.text || ""} rows={block.type==="heading" ? 2 : 4}
          onChange={event => change(index,blockHasItems(block.type) ? {...block,items:event.target.value.split("\n")} : {...block,text:event.target.value})}/>
      </label>
    </div>)}
    <button type="button" className="ad-button ad-secondary" disabled={blocks.length >= 50} onClick={() => setBlocks([...blocks,{type:"paragraph",text:""}])}><Plus size={16}/> Add text block</button>
  </section>;
}

function MediaPicker({pick}: {pick: (asset: MediaAsset) => void}) {
  const media = useResource<{items: MediaAsset[]}>("/api/media");
  const [id,setId] = useState("");
  const asset = media.data?.items.find(item => item.id === id);
  return <div className="ad-media-picker">
    <ResourceState {...media} retry={media.refresh}/>
    <label>Reuse media<select value={id} onChange={event => setId(event.target.value)}>
      <option value="">Choose a library file</option>{media.data?.items.map(item => <option key={item.id} value={item.id}>{item.filename} · {item.type}</option>)}
    </select></label>
    <button type="button" className="ad-button ad-secondary" disabled={!asset} onClick={() => {if(asset) pick(asset);}}>Attach media</button>
  </div>;
}

export function ContentEditor({item,user,kinds,onClose,onSaved}: {item?: Content; user: ConsoleUser; kinds: string[]; onClose: () => void; onSaved: () => void}) {
  const [draft,setDraft] = useState<Entry>(item ?? initial);
  const [blocks,setBlocks] = useState<Block[]>(item?.richText || []);
  const [seo,setSeo] = useState<Seo>(item?.seo || {});
  const [bodyPreview,setBodyPreview] = useState(false);
  const [metaError,setMetaError] = useState("");
  const [showMedia,setShowMedia] = useState(false);
  const [attached,setAttached] = useState("");
  const visibleFields = [...commonFields,...typeFields(draft.kind,draft.meta.section)];
  const structuredKeys = new Set(visibleFields.map(([key]) => key));
  const [extra,setExtra] = useState(() => JSON.stringify(Object.fromEntries(Object.entries(item?.meta || {}).filter(([key]) => !structuredKeys.has(key) && !fixedKeys.has(key))),null,2));
  const [busy,setBusy] = useState(false);
  const [problem,setProblem] = useState("");
  const availableKinds = [...new Set([...kinds,...presets.map(preset => preset.kind)])].sort();

  function update<K extends keyof Entry>(key: K,value: Entry[K]) {setDraft(old => ({...old,[key]:value}));}
  function meta(key: string,value: string) {setDraft(old => ({...old,meta:{...old.meta,[key]:value}}));}
  function choosePreset(index: string) {
    const preset = presets[Number(index)];
    if (!preset || !index) return;
    setDraft(old => {
      const properties = {...old.meta};
      delete properties.homepage;
      return {...old,kind:preset.kind,meta:{...properties,section:preset.section,...preset.meta}};
    });
  }
  function pick(asset: MediaAsset) {
    const image = asset.type === "image" ? asset.url : null;
    if (image) {
      setDraft(old => ({...old,meta:{...old.meta,image,imageAlt:asset.alt || ""}}));
    } else {
      try {
        const extended = readMetadata(extra);
        if (asset.type === "document") extended.downloads = writeDocument(extended.downloads,asset);
        if (asset.type === "video" && asset.videoUrl) extended.videoMediaId = asset.id;
        setExtra(JSON.stringify(extended,null,2));
      } catch (issue) {setMetaError(errorMessage(issue)); return;}
    }
    setMetaError("");
    setAttached(`${asset.filename} attached to the draft.`);
    setShowMedia(false);
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProblem(""); setMetaError("");
    let additional: Record<string,string>;
    try {additional = readMetadata(extra);}
    catch (issue) {setMetaError(errorMessage(issue)); return;}
    const known = Object.fromEntries([...structuredKeys,...fixedKeys].filter(key => draft.meta[key]).map(key => [key,draft.meta[key]]));
    for (const key of [...structuredKeys,...fixedKeys]) delete additional[key];
    const cleaned = blocks.flatMap<Block>(block => {
      if (blockHasItems(block.type)) {
        const items=block.items?.map(value => value.trim()).filter(Boolean) || [];
        return items.length ? [{type:block.type,items}] : [];
      }
      return block.text?.trim() ? [{type:block.type,text:block.text.trim()}] : [];
    });
    setBusy(true);
    try {
      await api(item ? "/api/cms/"+item.id : "/api/cms",item ? "PATCH" : "POST",{
        slug:draft.slug,kind:draft.kind,title:draft.title,description:draft.description,body:draft.body,
        workflow:true,revision:item?.revision,meta:{...additional,...known},richText:cleaned,seo,
      });
      onSaved();
    } catch (issue) {setProblem(errorMessage(issue));}
    finally {setBusy(false);}
  }

  return <Dialog title={item ? "Edit publication" : "New publication"} onClose={onClose} busy={busy}>
    <form className="ad-form" onSubmit={save}>
      {!item && <label>Content preset<select defaultValue="" onChange={event => choosePreset(event.target.value)}><option value="">Choose a preset</option>
        {presets.map((preset,index) => <option key={preset.label} value={String(index)}>{preset.label}</option>)}</select></label>}
      <div className="ad-fields"><label>Title<input required maxLength={160} value={draft.title} onChange={event => {
        const title=event.target.value;
        setDraft(old => ({...old,title,slug:!item && (!old.slug || old.slug===old.title.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")) ?
          title.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,120) : old.slug}));
      }}/></label>
      <label>URL slug<input required maxLength={120} pattern="[a-z0-9]+(-[a-z0-9]+)*" readOnly={!!item} value={draft.slug} onChange={event => update("slug",event.target.value)}/></label>
      <label>Public section<select value={draft.meta.section} onChange={event => meta("section",event.target.value)}>{Object.entries(sections).map(([key,copy]) => <option key={key} value={key}>{copy[0]}</option>)}</select></label>
      <label>Content type<select disabled={!!item} value={draft.kind} onChange={event => update("kind",event.target.value)}>{availableKinds.map(kind => <option key={kind} value={kind}>{humanize(kind)}</option>)}</select></label></div>
      {draft.meta.section === "about" && <label className="ad-check"><input type="checkbox" checked={draft.meta.homepage==="true"} onChange={event => meta("homepage",event.target.checked ? "true" : "")}/> Include in homepage editorial content</label>}
      <label>Summary<textarea required maxLength={500} rows={3} value={draft.description} onChange={event => update("description",event.target.value)}/></label>
      <label>Plain body<textarea required maxLength={24000} rows={5} value={draft.body} onChange={event => update("body",event.target.value)}/></label>
      <RichEditor {...{blocks,setBlocks}}/>
      <button type="button" className="ad-button ad-secondary" aria-expanded={bodyPreview} onClick={() => setBodyPreview(!bodyPreview)}>{bodyPreview ? "Hide preview" : "Preview changes"}</button>
      {bodyPreview && <Panel title={draft.title || "Publication preview"}><PreviewImage meta={draft.meta}/><p>{draft.description}</p><RichView blocks={blocks} body={draft.body}/></Panel>}
      <details className="ad-details"><summary>Translations and publication fields</summary>
        <div className="ad-fields">{visibleFields.map(([key,label,type]) => <label key={key}>{label}
          {type==="textarea" ? <textarea rows={3} value={draft.meta[key] || ""} onChange={event => meta(key,event.target.value)}/> : <input type={type || "text"} value={draft.meta[key] || ""} onChange={event => meta(key,event.target.value)}/>}
        </label>)}</div>
      </details>
      <details className="ad-details"><summary>Search engine metadata</summary>
        <label>SEO title<input value={seo.title || ""} maxLength={160} onChange={event => setSeo({...seo,title:event.target.value})}/></label>
        <label>SEO description<textarea rows={2} maxLength={320} value={seo.description || ""} onChange={event => setSeo({...seo,description:event.target.value})}/></label>
        <label>Canonical URL or path<input maxLength={512} value={seo.canonical || ""} onChange={event => setSeo({...seo,canonical:event.target.value})}/></label>
      </details>
      {hasPermission(user,"media.read") && <>
        <button type="button" className="ad-button ad-secondary" aria-expanded={showMedia} onClick={() => setShowMedia(!showMedia)}>{showMedia ? "Close media picker" : "Choose from media library"}</button>
        {showMedia && <MediaPicker pick={pick}/>}<Feedback>{attached}</Feedback>
      </>}
      <details className="ad-details"><summary>Additional metadata</summary><label>Additional metadata JSON<textarea rows={6} spellCheck={false} value={extra} onChange={event => setExtra(event.target.value)}/></label></details>
      <Feedback error>{metaError || problem}</Feedback>
      {item && <p className="ad-help">Revision {item.revision ?? "—"} · Last updated {dateLabel(item.updatedAt)}</p>}
      <button type="submit" className="ad-button" disabled={busy}>{busy ? "Saving…" : item ? "Save publication" : "Create draft"}</button>
    </form>
  </Dialog>;
}

