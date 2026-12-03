import { listContent } from "./content";
import type { User } from "./auth";
import type { Role } from "./schema";
import { capabilities } from "./identity-store";

type SearchResult = {id:string;title:string;description:string;href:string;type:string};
type Workspace = {view:string;title:string;description:string;roles?:Role[];assignedRole?:string;permissions?:string[]};
const normalize = (value: string) => value.normalize("NFC").toLocaleLowerCase().replace(/\s+/g, " ").trim();
const workspaces:Workspace[] = [
  {view:"profile",title:"My profile",description:"Account and role information"},
  {view:"notifications",title:"Notifications",description:"Updates from your workspace"},
  {view:"applications",title:"My applications",description:"Admissions drafts and submitted applications",assignedRole:"applicant"},
  {view:"review",title:"Application review",description:"Review submitted admissions applications",permissions:["admissions.read","admissions.review"]},
  {view:"content",title:"Website content",description:"Manage publications and university website content",roles:["superadmin"]},
  {view:"modules",title:"Module directory",description:"See the modules planned for your workspace"},
];
export async function search(raw:string,user:User|null,lang:string|null) {
  const query = normalize(raw.trim().slice(0,160));
  if (!query) return [];
  const results:SearchResult[] = [];
  const matches = (parts:string[]) => normalize(parts.join(" ")).includes(query);
  if (user) {
    const {roles,permissions,active}=await capabilities(user);
    for (const view of workspaces) {
      if (view.roles && !view.roles.includes(user.role)) continue;
      if (view.assignedRole && (!active || !roles.includes(view.assignedRole))) continue;
      if (view.permissions && !view.permissions.some(permission=>permissions.includes(permission))) continue;
      if (matches([view.title,view.description])) results.push({
        id:`portal-${view.view}`,title:view.title,description:view.description,href:`/portal/${view.view}`,type:"workspace",
      });
    }
  }
  const ranked = [];
  const bengali = lang === "bn";
  for (const item of await listContent()) {
    const titles = [item.title, item.meta.titleBn || ""].map(normalize);
    const rank = titles.some(title => title === query) ? 0
      : titles.some(title => title.startsWith(query)) ? 1
      : titles.some(title => title.includes(query)) ? 2
      : matches([item.description,item.meta.descriptionBn || ""]) ? 3 : 4;
    if (rank === 4 && !matches([item.kind,item.body,...Object.values(item.meta)])) continue;
    ranked.push({ rank, result: {
      id:item.id,title:bengali && item.meta.titleBn || item.title,
      description:bengali && item.meta.descriptionBn || item.description,href:`/explore/${item.meta.section}/${item.slug}`,type:item.kind,
    } });
  }
  ranked.sort((a,b) => a.rank - b.rank);
  return results.concat(ranked.map(({result}) => result)).slice(0,30);
}
