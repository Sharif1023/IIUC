"use client";
import { createContext, useCallback, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
type Language = "en" | "bn";
const key = "alderwick-language", signal = new EventTarget();
function subscribe(fn: () => void) {
  signal.addEventListener("change", fn); window.addEventListener("storage", fn);
  return () => { signal.removeEventListener("change", fn); window.removeEventListener("storage", fn); };
}
type ContextValue = {language:Language; setLanguage:(language:Language)=>void; t:(en:string,bn:string)=>string};
const Context = createContext<ContextValue>({language:"en",setLanguage:()=>{},t:en=>en});
export function LanguageProvider({children,defaultLanguage,enabledLanguages}:{children:ReactNode;defaultLanguage:Language;enabledLanguages:Language[]}) {
  const read=useCallback(()=>{
    try {
      const stored=localStorage.getItem(key);
      return (stored==="en"||stored==="bn")&&enabledLanguages.includes(stored)?stored:defaultLanguage;
    } catch {return defaultLanguage;}
  },[defaultLanguage,enabledLanguages]);
  const serverLanguage=useCallback(()=>defaultLanguage,[defaultLanguage]);
  const language = useSyncExternalStore(subscribe,read,serverLanguage);
  useEffect(()=>{document.documentElement.lang=language;},[language]);
  function setLanguage(value:Language){if(!enabledLanguages.includes(value))return;try{localStorage.setItem(key,value);}catch{return;}signal.dispatchEvent(new Event("change"));}
  return <Context.Provider value={{language,setLanguage,t:(en,bn)=>language==="bn"?bn:en}}>{children}</Context.Provider>;
}
export const useLanguage=()=>useContext(Context);
