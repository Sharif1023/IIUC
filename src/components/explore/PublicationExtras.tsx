"use client";

import Link from "next/link";
import { ArrowUpRight, Download } from "lucide-react";
import { useLanguage } from "@/components/public/Language";
import { mediaReference } from "@/content/editorial";
import "./publication-extras.css";

type RecordValue = Record<string, unknown>;

function isRecord(value: unknown): value is RecordValue {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function readJson(value: string | undefined): unknown {
  if (!value) return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

function records(value: string | undefined): RecordValue[] {
  const parsed = readJson(value);
  return Array.isArray(parsed) ? parsed.filter(isRecord) : [];
}

function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string" && Boolean(item.trim()))
    : [];
}

function copy(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function localAsset(value: unknown, destination: "documents" | "images") {
  const href = copy(value);
  const segments = href.split("/");
  if (segments[0] !== "" || segments[1] !== destination || segments.length < 3) return "";
  const valid = segments.slice(2).every(segment => /^[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/.test(segment));
  return valid ? href : "";
}

function linkTarget(value: unknown) {
  const href = copy(value);
  if (!href || /[\\\s\u0000-\u001f]/.test(href)) return "";
  if (href.startsWith("/") && !href.startsWith("//")) return href;
  if (!href.startsWith("https://")) return "";
  try {
    const url = new URL(href);
    return url.hostname && !url.username && !url.password ? href : "";
  } catch {
    return "";
  }
}

function paragraphs(text: string) {
  return text.split(/\n\s*\n/).filter(Boolean);
}

export function PublicationBody({body,meta,fallback}:{body:string;meta:Record<string,string>;fallback?:readonly [string,string]}) {
  const {language,t}=useLanguage();
  const translated=language==="bn"?meta.bodyBn:undefined;
  const rich=translated?[]:records(meta.richText);
  if (!rich.length) {
    const text=translated || body || (fallback ? t(...fallback) : "");
    return <>{paragraphs(text).map((paragraph,index)=><p key={index}
      lang={language==="bn"&&!translated&&body?"en":undefined}>{paragraph}</p>)}</>;
  }
  return <div lang={language==="bn"?"en":undefined}>{rich.map((block,index)=>{
    const text=copy(block.text);
    const items=strings(block.items);
    switch(block.type){
      case "heading":return text?<h3 key={index}>{text}</h3>:null;
      case "quote":return text?<blockquote key={index}>{text}</blockquote>:null;
      case "bulleted-list":return items.length>0?<ul key={index}>{items.map((item,i)=><li key={i}>{item}</li>)}</ul>:null;
      case "ordered-list":return items.length>0?<ol key={index}>{items.map((item,i)=><li key={i}>{item}</li>)}</ol>:null;
      case "paragraph":return text?<p key={index}>{text}</p>:null;
      default:return null;
    }
  })}</div>;
}

export function PublicationExtras({ meta }: { meta: Record<string, string> }) {
  const { t } = useLanguage();
  const media = readJson(meta.media);
  const video = isRecord(media) && /\.mp4$/i.test(copy(media.src)) ? localAsset(media.src, "images") : "";
  const poster = isRecord(media) ? localAsset(media.poster, "images") : undefined;
  const captions = isRecord(media) && /\.vtt$/i.test(copy(media.captions)) ? localAsset(media.captions, "images") : "";
  const videoTitle = isRecord(media) ? t(copy(media.title), copy(media.titleBn) || copy(media.title)) : "";
  const videoDescription = isRecord(media) ? t(copy(media.description), copy(media.descriptionBn) || copy(media.description)) : "";
  const sections = records(meta.sections).filter(section => copy(section.heading));
  const links = records(meta.links).flatMap(link => {
    const href = linkTarget(link.href);
    const label = t(copy(link.label), copy(link.labelBn) || copy(link.label));
    return href && label ? [{ href, label }] : [];
  });
  const downloads = records(meta.downloads).flatMap(file => {
    const reference=copy(file.href);
    const href = localAsset(reference,"documents") || (mediaReference(reference)?reference:"");
    const label = t(copy(file.label), copy(file.labelBn) || copy(file.label));
    return href && label ? [{ href, label }] : [];
  });
  const linkedVideo=linkTarget(meta.videoUrl);

  return <>
    {sections.map((section, index) => {
      const heading = t(copy(section.heading), copy(section.headingBn) || copy(section.heading));
      const description = t(copy(section.text), copy(section.textBn) || copy(section.text));
      const items = strings(section.items);
      const columns = strings(section.columns);
      const rows = Array.isArray(section.rows) ? section.rows.map(strings).filter(row => row.length === columns.length) : [];
      return (
        <section className="p2-publication-section" key={index}>
          <h3>{heading}</h3>
          {paragraphs(description).map((paragraph, i) => <p key={i}>{paragraph}</p>)}
          {items.length > 0 && <ul>{items.map((item, i) => <li key={i}>{item}</li>)}</ul>}
          {columns.length > 0 && rows.length > 0 && (
            <div className="p2-table-scroll" role="region" aria-label={heading} tabIndex={0}>
              <table>
                <thead><tr>{columns.map((column, i) => <th scope="col" key={i}>{column}</th>)}</tr></thead>
                <tbody>{rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody>
              </table>
            </div>
          )}
        </section>
      );
    })}
    {video && (
      <section className="p2-publication-section">
        <h3>{videoTitle || t("Video guide", "ভিডিও নির্দেশিকা")}</h3>
        <video className="ex-story-video" controls playsInline preload="metadata" poster={poster || undefined} aria-label={videoTitle || t("Video guide", "ভিডিও নির্দেশিকা")}>
          <source src={video} type="video/mp4" />
          {captions && <track kind="captions" src={captions} srcLang="en" label="English" default />}
          {t("Your browser can open the video guide from the link below.", "নিচের লিংক থেকে ভিডিও নির্দেশিকা খুলুন।")}
        </video>
        {videoDescription && <p>{videoDescription}</p>}
        <a href={video} download className="p2-resource-link"><Download size={17} />{t("Download video", "ভিডিও ডাউনলোড করুন")}</a>
      </section>
    )}
    {linkedVideo&&linkedVideo.startsWith("https://")&&!video&&<section className="p2-publication-section">
      <h3>{t("Video","ভিডিও")}</h3>
      <a className="p2-resource-link" href={linkedVideo} target="_blank" rel="noreferrer">{t("Watch video","ভিডিও দেখুন")}<ArrowUpRight size={17} aria-hidden/></a>
    </section>}
    {downloads.length > 0 && (
      <section className="p2-publication-section">
        <h3>{t("Downloads", "ডাউনলোড")}</h3>
        <ul className="p2-resources">
          {downloads.map(({ href, label }, index) => (
            <li key={index}><a className="p2-resource-link" href={href} download><Download size={17} aria-hidden />{label}</a></li>
          ))}
        </ul>
      </section>
    )}
    {links.length > 0 && (
      <section className="p2-publication-section">
        <h3>{t("Related information", "সম্পর্কিত তথ্য")}</h3>
        <ul className="p2-resources">
          {links.map(({ href, label }, index) => (
            <li key={index}>
              {href.startsWith("/")
                ? <Link className="p2-resource-link" href={href}>{label}<ArrowUpRight size={17} aria-hidden /></Link>
                : <a className="p2-resource-link" href={href}>{label}<ArrowUpRight size={17} aria-hidden /></a>}
            </li>
          ))}
        </ul>
      </section>
    )}
  </>;
}
