import type { Metadata } from "next";
import { AccountRecovery } from "@/components/portal/account-security";
import "../../portal/portal.css";

export const metadata:Metadata={title:"Reset password",robots:{index:false,follow:false}};

export default function Page() { return <AccountRecovery purpose="reset"/>; }
