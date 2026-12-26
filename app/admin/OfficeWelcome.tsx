"use client";
import {useLayoutEffect, useRef} from "react";

export default function OfficeWelcome() {
  const dialog = useRef<HTMLDialogElement>(null);
  const started = useRef(false);
  useLayoutEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (!started.current) {
      try {
        const age = Date.now() - Number(sessionStorage.getItem("aude:welcome"));
        sessionStorage.removeItem("aude:welcome");
        if (age < 0 || age > 30000 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      } catch { return; }
      started.current = true;
    }
    el.showModal();
    el.closest(".officeFrame")?.removeAttribute("data-arriving");
    const timer = window.setTimeout(() => el.close(), 5100);
    return () => { window.clearTimeout(timer); el.close(); };
  }, []);
  return <dialog ref={dialog} className="officeWelcome" aria-label="아우데 오피스 환영 인사" onClick={e=>e.currentTarget.close()}>
    <div>
      <span>AUDE OFFICE</span>
      <strong>회장님, 환영합니다.</strong>
      <p>당신의 하루가 누군가의 새로운 시작이 됩니다.</p>
    </div>
    <button type="button">건너뛰기</button>
  </dialog>;
}
