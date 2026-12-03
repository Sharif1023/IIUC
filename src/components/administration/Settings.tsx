"use client";
import { useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { api, errorMessage, useResource } from "@/components/portal/api";
import { homepageImageAllowed, homepageLabels, isDefaultHomepageKey, maxHomepageSections,
  type CustomHomepageKey, type HomepageSection, type SiteSettings, type NavigationMenu as Menu,
  type NavigationLink as MenuChild, type LanguageCode } from "@/content/site-settings";
import { Empty, Feedback, Heading, Panel, ResourceState } from "./primitives";

type TextKey = {[K in keyof SiteSettings]: SiteSettings[K] extends string ? K : never}[keyof SiteSettings];
type HomepageUpdate = { sections: HomepageSection[]; remove: CustomHomepageKey[] };
const homepageFields = [
  ["heading","Heading","text",160],["headingBn","Bengali heading","text",160],
  ["description","Description","textarea",500],["descriptionBn","Bengali description","textarea",500],
  ["imageUrl","Image URL","text",350],["imageAlt","Image alt text","text",240],
] as const;

const fields: {title: string; fields: [TextKey, string, string?][]}[] = [
  {title: "University information", fields: [["name","University name"],["nameBn","University name in Bengali"],["description","University description","textarea"],["descriptionBn","University description in Bengali","textarea"]]},
  {title: "Branding", fields: [["logoUrl","Logo URL"],["primaryColor","Primary color","color"],["accentColor","Accent color","color"]]},
  {title: "Contact and footer", fields: [["contactEmail","Contact email","email"],["contactPhone","Contact phone","tel"],["address","University address","textarea"],["footerText","Footer text","textarea"],["footerTextBn","Footer text in Bengali","textarea"]]},
  {title: "Communications and system", fields: [["emailFrom","Email sender address","email"],["maintenanceMessage","Public service message","textarea"]]},
  {title: "Search engine settings", fields: [["seoTitle","Site title"],["seoDescription","Site description","textarea"],["canonicalUrl","Canonical website URL","url"]]},
];
const languages = [["en","English"],["bn","Bengali"]] as const;

function useSave<T>(path: string, refresh: () => void) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [notice, setNotice] = useState("");
  async function save(data: T) {
    setBusy(true);
    setProblem("");
    setNotice("");
    try {
      await api(path, "PATCH", data);
      setNotice("Changes saved.");
      refresh();
    } catch (issue) { setProblem(errorMessage(issue)); }
    finally { setBusy(false); }
  }
  return { save, busy, problem, notice };
}
function SaveFeedback({busy, problem, canWrite, pristine=false}: {busy: boolean; problem: string; canWrite: boolean; pristine?:boolean}) {
  return <div className="ad-save-area"><Feedback error>{problem}</Feedback>{canWrite && <button className="ad-button" type="submit" disabled={busy || pristine}>{busy ? "Saving…" : "Save changes"}</button>}</div>;
}

function SettingsForm({initial, canWrite, save, busy, problem}: {
  initial: SiteSettings; canWrite: boolean; save: (data: Partial<SiteSettings>) => void; busy: boolean; problem: string;
}) {
  const [draft, setDraft] = useState(initial);
  const changed=Object.fromEntries(Object.entries(draft).filter(([key,value]) => value !== initial[key as keyof SiteSettings]));
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (Object.keys(changed).length) save(changed);
  }
  function setField<K extends keyof SiteSettings>(key: K, value: SiteSettings[K]) {
    setDraft(previous => ({...previous,[key]:value}));
  }
  return <form className="ad-form" onSubmit={submit}>
    <fieldset disabled={!canWrite || busy}>
      {fields.map(({title,fields}) => <Panel key={title} title={title}>
        <div className="ad-fields">{fields.map(([key,label,type]) => <label key={key}>{label}
          {type === "textarea" ? <textarea rows={3} value={draft[key] ?? ""} onChange={event => setField(key,event.target.value)}/> :
            <input type={type || "text"} value={draft[key] ?? ""} onChange={event => setField(key,event.target.value)}/>}
        </label>)}</div>
        {title === "Communications and system" && <label className="ad-check"><input type="checkbox" checked={draft.notificationsEnabled} onChange={event => setField("notificationsEnabled",event.target.checked)}/> Enable system notifications</label>}
      </Panel>)}
      <Panel title="Languages">
        <div className="ad-fields"><label>Default language<select value={draft.defaultLanguage} onChange={event => setField("defaultLanguage",event.target.value as LanguageCode)}>
          {languages.filter(([code]) => draft.enabledLanguages.includes(code)).map(([code,name]) => <option key={code} value={code}>{name}</option>)}
        </select></label>
        <div><p className="ad-label">Enabled languages</p>{languages.map(([code,name]) => <label className="ad-check" key={code}>
          <input type="checkbox" checked={draft.enabledLanguages.includes(code)} disabled={code === draft.defaultLanguage}
            onChange={event => setField("enabledLanguages",event.target.checked ? [...draft.enabledLanguages,code] : draft.enabledLanguages.filter(value => value !== code))}/>{name}
        </label>)}</div></div>
      </Panel>
    </fieldset>
    <SaveFeedback busy={busy} problem={problem} canWrite={canWrite} pristine={!Object.keys(changed).length}/>
  </form>;
}

export function UniversitySettings({canWrite}: {canWrite: boolean}) {
  const path = "/api/administration/settings";
  const resource = useResource<{settings: SiteSettings}>(path);
  const change = useSave<Partial<SiteSettings>>(path,resource.refresh);
  return <><Heading title="University settings" subtitle="Manage branding, public contact information, languages, and site-wide preferences."/>
    <ResourceState {...resource} retry={resource.refresh}/><Feedback>{change.notice}</Feedback>
    {resource.data && <SettingsForm initial={resource.data.settings} canWrite={canWrite} {...change}/>}
  </>;
}

function move<T>(rows: T[], index: number, direction: -1 | 1) {
  const target = index + direction;
  if (target < 0 || target >= rows.length) return rows;
  const result = [...rows];
  [result[index],result[target]] = [result[target],result[index]];
  return result;
}

function HomepageForm({initial, canWrite, busy, problem, save}: {initial: HomepageSection[]; canWrite: boolean; busy: boolean; problem: string; save: (data: HomepageUpdate) => void}) {
  const [rows,setRows] = useState([...initial].sort((a,b) => a.position-b.position));
  const [lastAdded,setLastAdded] = useState<CustomHomepageKey>();
  const original=new Map(initial.map(row=>[row.key,row]));
  const remove=initial.flatMap(({key})=>!isDefaultHomepageKey(key)&&!rows.some(row=>row.key===key)?[key]:[]);
  const sections=rows.map((row,position) => ({...row,position})).filter(row=>{
    const previous=original.get(row.key);
    return !previous || row.position!==previous.position || row.visible!==previous.visible ||
      homepageFields.some(([field])=>row[field]!==previous[field]);
  });
  function addSection() {
    const key:CustomHomepageKey=`custom-${crypto.randomUUID()}`;
    setRows(previous=>[...previous,{key,position:previous.length,visible:true,heading:""}]);
    setLastAdded(key);
  }
  return <form className="ad-form" onSubmit={event => {event.preventDefault(); save({sections,remove});}}>
    <Panel title="Homepage sections">
      {rows.length === 0 && <Empty>No homepage sections are configured.</Empty>}
      <ul className="ad-settings-list">{rows.map((row,index) => {
        const key=row.key;
        const builtIn=isDefaultHomepageKey(key);
        const label=builtIn?homepageLabels[key]:row.heading||"Custom section";
        function setSection(update: Partial<HomepageSection>) {
          setRows(previous => previous.map(item => item.key === row.key ? {...item,...update} : item));
        }
        return <li key={row.key}>
          <div className="ad-settings-row">
            <label className="ad-check"><input type="checkbox" disabled={!canWrite || busy} checked={row.visible} onChange={event => setSection({visible:event.target.checked})}/> {label}</label>
            <div className="ad-row-actions">
              <button type="button" className="ad-icon" aria-label={`Move ${label} up`} disabled={!canWrite || busy || index===0} onClick={() => setRows(move(rows,index,-1))}><ArrowUp size={17}/></button>
              <button type="button" className="ad-icon" aria-label={`Move ${label} down`} disabled={!canWrite || busy || index===rows.length-1} onClick={() => setRows(move(rows,index,1))}><ArrowDown size={17}/></button>
              {!builtIn && canWrite && <button type="button" className="ad-icon ad-danger" aria-label={`Remove ${label}`} disabled={busy} onClick={() => setRows(previous=>previous.filter(section=>section.key!==row.key))}><Trash2 size={17}/></button>}
            </div>
          </div>
          <details className="ad-details ad-homepage-details" open={row.key===lastAdded?true:undefined}>
            <summary>Content for {builtIn?label.toLowerCase():label}</summary>
            {builtIn && <p className="ad-help">Leave a field empty to use the default content.</p>}
            <fieldset className="ad-fields" disabled={!canWrite || busy}>{homepageFields.filter(([key]) =>
              !key.startsWith("image") || homepageImageAllowed(row.key)).map(([key,label,type,maxLength]) => <label key={key}>{label}
              {type === "textarea" ?
                <textarea value={row[key] || ""} rows={2} maxLength={maxLength} onChange={event => setSection({[key]:event.target.value})}/> :
                <input value={row[key] || ""} maxLength={maxLength} onChange={event => setSection({[key]:event.target.value})}/>}
            </label>)}</fieldset>
          </details>
        </li>;
      })}</ul>
      {canWrite && <button type="button" className="ad-button ad-secondary" disabled={busy || rows.length>=maxHomepageSections} onClick={addSection}><Plus size={16}/> Add homepage section</button>}
    </Panel>
    <SaveFeedback {...{busy,problem,canWrite}} pristine={!sections.length && !remove.length}/>
  </form>;
}

export function HomepageSettings({canWrite}: {canWrite: boolean}) {
  const path = "/api/administration/homepage";
  const resource = useResource<{sections: HomepageSection[]}>(path);
  const change = useSave<HomepageUpdate>(path,resource.refresh);
  return <><Heading title="Homepage" subtitle="Manage content, visibility, and section order on the public homepage."/>
    <ResourceState {...resource} retry={resource.refresh}/><Feedback>{change.notice}</Feedback>
    {resource.data && <HomepageForm initial={resource.data.sections} canWrite={canWrite} {...change}/>}
  </>;
}

const newLink = (): MenuChild => ({label:"",labelBn:"",href:""});
function LinkFields({value, onChange}: {value: MenuChild; onChange: (value: MenuChild) => void}) {
  return <div className="ad-fields ad-fields-3">
    <label>Label<input required maxLength={100} value={value.label} onChange={event => onChange({...value,label:event.target.value})}/></label>
    <label>Bengali label<input maxLength={100} value={value.labelBn} onChange={event => onChange({...value,labelBn:event.target.value})}/></label>
    <label>Destination<input required maxLength={500} placeholder="/explore/about" value={value.href} onChange={event => onChange({...value,href:event.target.value})}/></label>
  </div>;
}
function NavForm({initial, canWrite, save, busy, problem}: {initial: Menu[]; canWrite: boolean; save: (data: {menus:Menu[]}) => void; busy: boolean; problem: string}) {
  const [menus,setMenus] = useState(initial);
  function update(value: Menu) { setMenus(items => items.map(item => item.id === value.id ? value : item)); }
  return <form className="ad-form" onSubmit={event => {event.preventDefault(); save({menus});}}>
    <fieldset disabled={!canWrite || busy}>
      {!menus.length && <Empty>No custom menus are configured.</Empty>}
      {menus.map((menu,index) => <Panel key={menu.id} title={menu.label || `Menu ${index+1}`} action={canWrite && <div className="ad-row-actions">
        <button type="button" className="ad-icon" aria-label="Move menu up" disabled={index === 0} onClick={() => setMenus(move(menus,index,-1))}><ArrowUp size={16}/></button>
        <button type="button" className="ad-icon" aria-label="Move menu down" disabled={index === menus.length-1} onClick={() => setMenus(move(menus,index,1))}><ArrowDown size={16}/></button>
        <button type="button" className="ad-icon ad-danger" aria-label="Remove menu" onClick={() => setMenus(menus.filter(item => item.id !== menu.id))}><Trash2 size={16}/></button>
      </div>}>
        <LinkFields value={menu} onChange={value => update({...menu,...value})}/>
        <label className="ad-select-width">Placement<select value={menu.location} onChange={event => update({...menu,location:event.target.value as Menu["location"]})}>
          <option value="main">Main navigation</option><option value="footer">Footer</option>
        </select></label>
        {menu.children.map((child,childIndex) => <div className="ad-nested" key={childIndex}>
          <LinkFields value={child} onChange={value => update({...menu,children:menu.children.map((old,i) => i===childIndex ? value : old)})}/>
          {canWrite && <button type="button" className="ad-icon ad-danger" aria-label="Remove child link" onClick={() => update({...menu,children:menu.children.filter((_,i) => i!==childIndex)})}><Trash2 size={16}/></button>}
        </div>)}
        {canWrite && <button type="button" className="ad-button ad-secondary" disabled={menu.children.length>=15} onClick={() => update({...menu,children:[...menu.children,newLink()]})}><Plus size={16}/> Add child link</button>}
      </Panel>)}
      {canWrite && <button type="button" className="ad-button ad-secondary" disabled={menus.length>=40} onClick={() => setMenus([...menus,{...newLink(),id:crypto.randomUUID(),location:"main",children:[]}])}><Plus size={16}/> Add menu</button>}
    </fieldset>
    <SaveFeedback {...{busy,problem,canWrite}}/>
  </form>;
}

export function NavigationSettings({canWrite}: {canWrite: boolean}) {
  const path = "/api/administration/navigation";
  const resource = useResource<{menus: Menu[]}>(path);
  const change = useSave<{menus: Menu[]}>(path,resource.refresh);
  return <><Heading title="Navigation" subtitle="Manage website links, mega-menu children, and footer destinations."/>
    <ResourceState {...resource} retry={resource.refresh}/><Feedback>{change.notice}</Feedback>
    {resource.data && <NavForm initial={resource.data.menus} canWrite={canWrite} {...change}/>}
  </>;
}

