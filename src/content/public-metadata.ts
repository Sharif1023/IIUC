import type { Metadata } from "next";
import type { PublicSeedItem } from "./public-seed";

export function publicMetadata(item:PublicSeedItem):Metadata {
  const title=item.meta.seoTitle||item.title;
  const description=item.meta.seoDescription||item.description;
  const path=item.meta.seoCanonical;
  if (path?.startsWith("/")&&!path.startsWith("//")&&!/[\\\s]/.test(path)) {
    return {title,description,alternates:{canonical:path}};
  }
  try {
    const canonical=new URL(path);
    if (canonical.protocol==="https:"&&!canonical.username&&!canonical.password) {
      return {title,description,alternates:{canonical}};
    }
  } catch {
    // A canonical override is optional.
  }
  return {title,description};
}

