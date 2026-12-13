import {smsReady} from "./account/phone";
import { currentMember } from "./account/actions";
import { admin } from "./lib/tat";
import type { Metadata } from "next";
import SiteHeader from "./SiteHeader";
import "./globals.css";
import "./logo.css";
import "./refinements.css";
import "./hero-image.css";
import "./header-refresh.css";
import "./site-header.css";
import "./polish.css";
import "./story-balance.css";
import "./counselor-portrait.css";

export const metadata: Metadata = {
  title: "아우데 심리상담 | 용기를 내어, 당신의 이야기를",
  description: "관계, 진로와 감정의 어려움을 함께 살피는 온라인 개인상담. 당신이 지나온 이야기에서 새로운 가능성을 발견합니다.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const preview=await admin();
  const signedIn=Boolean(await currentMember().catch(() => null));
  return (
    <html lang="ko">
      <body data-access={signedIn?"member":preview||smsReady?"signup":"guest"}>
        <SiteHeader showSignup={preview} signedIn={signedIn} />
        {children}
      </body>
    </html>
  );
}
