"use client";
import { useLanguage } from "./Language";
import "./share-links.css";

const networks = [
  { name: "Facebook", mark: "f", shareUrl: "https://www.facebook.com/sharer/sharer.php?u=" },
  { name: "LinkedIn", mark: "in", shareUrl: "https://www.linkedin.com/sharing/share-offsite/?url=" },
];

export function ShareLinks() {
  const { t } = useLanguage();
  return <div className="au-share-links">{networks.map(network => {
    const label = t("Share on " + network.name, network.name + "-এ শেয়ার করুন");
    return <button type="button" key={network.name} title={label} aria-label={label} onClick={() => {
      const page = window.location.origin + window.location.pathname;
      window.open(network.shareUrl + encodeURIComponent(page), "_blank", "noopener,noreferrer");
    }}><span aria-hidden="true">{network.mark}</span></button>;
  })}</div>;
}
