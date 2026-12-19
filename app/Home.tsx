"use client";
import {useIntake} from "./useIntake"
import {notice,unavailable} from "./intake"

import {Privacy,Sensitive, type Scope} from "./Privacy";
import { preload } from "react-dom";
import { FormEvent, useEffect, useRef, useState } from "react";
import "./story-letter.css";
import "./home-scroll.css";
import "./door-light.css";
import StoryConfirmation from "./StoryConfirmation";
import { revealHomeSections } from "./home-scroll";

import {contactEmail} from "./office-contact";
const openChatUrl = "https://m.site.naver.com/2hPA6";

function ArrowIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
}

import TestCatalog from './TestCatalog'
import { singleAssessmentTests } from "./prices";

export default function Home({journal}:{journal:React.ReactNode}) {
  preload("/api/hero-image", {as: "image", type: "image/webp"});
  const guide = useRef<HTMLDialogElement>(null);
  const [access,setAccess]=useState("");
  const home = useRef<HTMLElement>(null);
  const storyForm = useRef<HTMLFormElement | null>(null);
  const storySuccess = useRef<HTMLHeadingElement | null>(null);
  const storySending = useRef(false);
  const storyRequestId = useRef<string | null>(null);
  const [storyLength, setStoryLength] = useState(0);
  const [pendingStory, setPendingStory] = useState<Record<string, string | boolean> | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [storyError, setStoryError] = useState("");
  const [storyStatus, setStoryStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [counselingModalOpen, setCounselingModalOpen] = useState(false);
  const [capacityModalOpen, setCapacityModalOpen] = useState(false);
  const intake=useIntake()
  const counselingOpen=intake?.counselingOpen===true
  const assessmentOpen=intake?.assessmentOpen===true

  const [privacy,setPrivacy]=useState<Scope|"all"|null>(null);
  const privacyModalOpen=!!privacy;

  useEffect(() => {
    if (!home.current) return;
    const cleanup = revealHomeSections(home.current);
    const layer = home.current.querySelector(".hero-scroll-image");
    const observer = new IntersectionObserver(([entry]) => {
      layer?.toggleAttribute("data-lit", entry.isIntersecting);
    });
    if (layer) observer.observe(layer);
    return () => { observer.disconnect(); cleanup?.(); };
  }, []);

  useEffect(() => {
    if (storyStatus !== "sent") return;
    storySuccess.current?.focus({ preventScroll: true });
    storySuccess.current?.scrollIntoView({ block: "center", behavior: "instant" });
  }, [storyStatus]);

  useEffect(() => {
    void fetch("/api/visits", { method: "POST" }).catch(() => undefined);


    const showCapacityNotice = () => setCapacityModalOpen(true);
    window.addEventListener("aude-counseling-closed", showCapacityNotice);
    return () => window.removeEventListener("aude-counseling-closed", showCapacityNotice);
  }, []);

  useEffect(() => {
    if (!testModalOpen && !counselingModalOpen && !capacityModalOpen && !privacyModalOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || document.querySelector(".testInfo[open]")) return;
      setTestModalOpen(false);
      setCounselingModalOpen(false);
      setCapacityModalOpen(false);
      setPrivacy(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [testModalOpen, counselingModalOpen, capacityModalOpen, privacyModalOpen]);

  useEffect(()=>{
    if(!intake)return
    if(intake.counselingOpen||intake.assessmentOpen){setCapacityModalOpen(false);return}
    setCounselingModalOpen(false)
    if(intake===unavailable)return
    try{if(new URLSearchParams(location.search).has('intake')||localStorage.getItem('aude-capacity-notice-hidden')!==new Date().toLocaleDateString('en-CA'))setCapacityModalOpen(true)}catch{}
  },[intake?.counselingOpen,intake?.assessmentOpen,intake===unavailable])
  function openCounselingForm() {
    setAccess(document.body.dataset.access || "");
    showChoices();
  }

  useEffect(() => {
    setAccess(document.body.dataset.access || "");
  }, []);
  function showChoices() {
    window.dispatchEvent(new Event('aude-intake-check'))
    if (!counselingOpen && !assessmentOpen) return setCapacityModalOpen(true);
    setCounselingModalOpen(true);
  }

  function hideCapacityNoticeToday() {
    localStorage.setItem("aude-capacity-notice-hidden", new Date().toLocaleDateString("en-CA"));
    setCapacityModalOpen(false);
  }

  async function sendSubmission(payload: Record<string, string | boolean>) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch("/api/submit", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({...payload,privacyVersion:"aude-2026-12-v1"}),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(response.status < 500 && result.error ? result.error : "접수 결과를 확인하지 못했습니다. 입력한 내용은 그대로 남아 있습니다. 잠시 후 같은 내용으로 다시 시도해 주세요.");
      }
      const result = await response.json().catch(() => null);
      if (result?.ok !== true) throw new Error("접수 결과를 확인하지 못했습니다. 입력한 내용은 그대로 남아 있습니다. 같은 내용으로 다시 시도해 주세요.");
    } catch (error) {
      if (controller.signal.aborted) throw new Error(payload.type === "story"
        ? "접수 확인이 지연되고 있습니다. 이미 접수되었을 수도 있으니 같은 내용으로 다시 시도해 주세요. 같은 사연은 중복 저장하지 않습니다."
        : "접수 확인이 지연되고 있습니다. 잠시 후 다시 확인해 주세요.");
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  async function submitStory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (storySending.current || pendingStory) return;
    const data = new FormData(form);
    const nickname = String(data.get("nickname") || "익명");
    const ageGroup = String(data.get("ageGroup") || "");
    const gender = String(data.get("gender") || "");
    const story = String(data.get("story") || "");
    setStoryError("");
    if (!story.trim()) {
      setStoryError("사연 내용을 입력해 주세요. 공백만으로는 보낼 수 없습니다.");
      setStoryStatus("error");
      form.querySelector<HTMLTextAreaElement>("[name=story]")?.focus();
      return;
    }
    const email = String(data.get("email") || "").trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setStoryError("이메일 주소를 확인해 주세요. 답장을 원하지 않으면 비워두셔도 됩니다.");
      setStoryStatus("error");
      form.querySelector<HTMLInputElement>("[name=email]")?.focus();
      return;
    }
    storyForm.current = form;
    setStoryStatus("idle");
    if (!storyRequestId.current) {
      // Keep only an opaque retry key, never the visitor's story or contact data.
      // A reload after a lost response must reuse the same submission identity.
      try {
        const saved = sessionStorage.getItem("aude-story-request-v1");
        storyRequestId.current = saved && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(saved) ? saved : crypto.randomUUID();
        sessionStorage.setItem("aude-story-request-v1", storyRequestId.current);
      } catch {
        storyRequestId.current = crypto.randomUUID();
      }
    }
    setPendingStory({
      type: "story", email, nickname, ageGroup, gender, story,
      requestId: storyRequestId.current,

      privacyConsent:data.has("privacyConsent"), sensitiveConsent:data.has("sensitiveConsent"),
      website: String(data.get("website") || ""),
    });
  }

  async function confirmStory() {
    if (!pendingStory || storySending.current) return;
    storySending.current = true;
    setStoryStatus("sending");
    setStoryError("");
    try {
      await sendSubmission({ ...pendingStory, contentConsent: "동의" });
      try { sessionStorage.removeItem("aude-story-request-v1"); } catch { /* Storage may be unavailable. */ }
      storyRequestId.current = null;
      storyForm.current?.reset();
      setPendingStory(null);
      setStoryStatus("sent");
    } catch (error) {
      setStoryError(error instanceof Error && error.message !== "Failed to fetch" ? error.message : "인터넷 연결을 확인해 주세요. 입력한 내용은 그대로 남아 있습니다.");
      setStoryStatus("error");
    } finally {
      storySending.current = false;
    }
  }


  return (
    <main ref={home}>
      <header className="header">
        <a className="brand" href="#top" aria-label="아우데 심리상담 홈">
          <span className="brandMark">A</span>
          <span>AUDE<br /><small>PSYCHOLOGICAL COUNSELING</small></span>
        </a>
        <button className="menuButton" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen} aria-label="메뉴 열기">
          <span /><span />
        </button>
        <nav className={menuOpen ? "nav open" : "nav"} aria-label="주요 메뉴">
          <a href="#about" onClick={() => setMenuOpen(false)}>아우데 소개</a>
          <a href="#counseling" onClick={() => setMenuOpen(false)}>상담 안내</a>
          <a href="#counselor" onClick={() => setMenuOpen(false)}>상담자</a>
          <a className="navCta" href="#counseling" onClick={(event) => {
            event.preventDefault();
            setMenuOpen(false);
            setCounselingModalOpen(false);
            window.setTimeout(() => document.getElementById("counseling")?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
          }}>상담 신청하기</a>
        </nav>
      </header>

      <div className="hero-scroll-track" id="top">
        <section className="hero">
          <div className="hero-scroll-image" aria-hidden="true">
            <div className="doorLight">
              <span className="doorShadow"/>
              <span className="doorGlow"/>
              {[[68,44],[71,64],[66,73],[63,82],[70,32],[74,55],[69,76]].map(([x,y],i)=>
                <i key={i} style={{left:x+'%',top:y+'%',animationDelay:-i*2.7+'s',animationDuration:10+i*1.3+'s'}}/>
              )}
            </div>
          </div>
          <div className="heroCopy">
            <p className="eyebrow">AUDE · 용기를 내다</p>
            <h1>용기는,<br />내 이야기를 꺼내는 데서<br />시작됩니다.</h1>
            <p className="heroText">관계, 감정, 진로를 위한 온라인 심리상담</p>
            <div className="heroActions">
              <a className="primaryButton heroChoice" href="#story">
                <span className="heroChoiceCopy"><small>STORY</small><strong>익명으로 사연 보내기</strong></span><ArrowIcon />
              </a>
              <button className={`secondaryButton heroChoice${counselingOpen || assessmentOpen ? "" : " isDisabled"}`} type="button" disabled={!intake} onClick={() => counselingOpen || assessmentOpen ? document.getElementById("counseling")?.scrollIntoView({behavior:"smooth"}) : setCapacityModalOpen(true)}>
                <span className="heroChoiceCopy"><small>COUNSELING</small><strong>{counselingOpen ? "온라인 상담 신청하기" : assessmentOpen ? "심리검사 신청하기" : (!intake?"접수 확인 중":intake===unavailable?"접수 상태 확인":"현재 신청 마감")}</strong></span><ArrowIcon />
              </button>
            </div>
          </div>
          <div className="heroArt" aria-hidden="true">
            <div className="halo" />
            <div className="courageLine"><span>AUDE</span></div>
            <p>지금의 당신 너머,<br />또 다른 당신.</p>
          </div>
          <p className="scrollHint">SCROLL TO LISTEN</p>
          <p className="hero-scroll-chapter" aria-hidden="true"><span>지금의 당신 너머,<br />또 다른 당신.</span></p>
        </section>
      </div>

      <section className="intro section" id="about" aria-labelledby="aboutTitle">
        <div className="aboutPhoto">
          <img src="/aude-turning-page.webp" alt="햇살이 비치는 책상 위에서 한 장씩 넘어가는 노트" width="1536" height="1024" loading="lazy" />
        </div>
        <div className="introBody">
          <p className="sectionNumber">01 / ABOUT AUDE</p>
          <h2 id="aboutTitle">새로운 선택, 그리고 용기.</h2>
          <p className="aboutMeaning">아우데(Aude)는 라틴어로 <em>‘용기를 내라’는 뜻입니다.</em></p>
          <p>사람과 마음, 삶을 탐구하는 심리상담 공간입니다.</p>


        </div>
      </section>

      <section className="counseling section" id="counseling">
        <p className="sectionNumber light">02 / ONLINE COUNSELING</p>
        <div className="sectionHeadingRow">
          <h2>어디에서든,<br />당신의 속도로.</h2>

        </div>
        <div className="serviceGrid">
          <article>
            <span>01</span>
            <h3>개인상담 <em>(비대면)</em></h3>

            <strong>60분 · 80,000원</strong>
            <p>3회기 이상 진행 시 심리검사비 무료</p>
            <p>대면상담은 신청 후 개별 문의</p>
            <button className="testModalTrigger" type="button" onClick={()=>guide.current?.showModal()}>상담 진행 방식 살펴보기 <ArrowIcon /></button>
          </article>
          <article id="assessment" className="assessmentService">
            <span>02</span>
            <h3>심리검사·해석상담</h3>

            <strong>단일 검사 · {singleAssessmentTests[0][1]}~</strong>
            <p className="testDuration">해석상담 <b>단일 40분 · 기본 3종 및 맞춤형 80분</b></p>
            <p>요약 해석본 제공</p>
            <p>기본 3종 · 개인 맞춤형 각 140,000원</p>
            <button className="testModalTrigger" type="button" onClick={() => setTestModalOpen(true)}>검사 종류 살펴보기 <ArrowIcon /></button>
          </article>
        </div>
        <dialog ref={guide} className="audeGuide" aria-labelledby="guideTitle">
          <button className="testModalClose" type="button" onClick={()=>guide.current?.close()} aria-label="닫기">×</button>
          <h3 id="guideTitle">개인상담 진행 방식</h3>
          <ol className="consultSteps">
            <li><b>회원가입 · 로그인</b></li>
            <li><b>개인상담 신청</b></li>
            <li><b>일정 조율</b></li>
            <li><b>예약 확정</b></li>
            <li><b>화상상담 60분</b></li>
          </ol>
          <button type="button" className="guideApply" onClick={()=>{guide.current?.close();openCounselingForm()}}>상담 신청하기 <ArrowIcon /></button>
        </dialog>
        <div className="counselingCta">
          <div className="counselingCtaInner">
            <button className={`counselingApplyButton${counselingOpen || assessmentOpen ? "" : " isDisabled"}`} type="button" disabled={!intake} onClick={openCounselingForm}>{counselingOpen ? "상담 신청하기" : assessmentOpen ? "심리검사 신청하기" : (!intake?"접수 확인 중":intake===unavailable?"접수 상태 확인":"현재 신청 마감")} <ArrowIcon /></button>
          </div>
        </div>
      </section>

      <section className="counselor section" id="counselor">
        <div className="bioTitle">
          <p className="sectionNumber">03 / COUNSELOR</p>
          <h2>상담자 소개</h2>
        </div>
        <img className="bioPhoto" src="/aude-conversation.webp" width="1122" height="1402" loading="lazy" alt="햇살 아래 작은 테이블을 사이에 두고 놓인 두 의자" />
        <dl className="bioFacts">
            <div><dt>학력</dt><dd>한국교원대학교 교육학사<br />한국교원대학교 일반대학원 상담심리전공</dd></div>
            <div><dt>경력</dt><dd><b>現</b> 대학상담센터 상담자<br /><b>前</b> 고등학교 진로·진학상담부장</dd></div>
            <div><dt>자격</dt><dd>전문상담교사 1급 (교육부)<br />상담심리사 2급 (한국상담심리학회)<br />청소년상담사 2급 (여성가족부)<br />독서심리상담사 1급 (한국산업인력진흥원)</dd></div>
            <div><dt>상담 관점</dt><dd>아들러 심리학 · 내러티브 상담</dd></div>
        </dl>
      </section>

      {journal}
      <section className="storyLetter section" id="story" aria-labelledby="story-title">
        <div className="letterHeading">
          <div><p className="sectionNumber">05 / SEND YOUR STORY</p><h2 id="story-title">마음에 걸린 이야기를<br />보내주세요.</h2></div>
          <nav className="storyChannels" aria-label="외삼춘 상담소 채널">
            <a href="https://www.youtube.com/@외상춘상담소" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9l5 3-5 3z" fill="currentColor"/></svg>YouTube ↗</a>
            <a href="https://www.instagram.com/next.door.uncle/" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r=".65" fill="currentColor"/></svg>Instagram ↗</a>
          </nav>
        </div>
        {storyStatus === "sent" ? <div className="letterSuccess" role="status"><h3 ref={storySuccess} tabIndex={-1}>사연을 잘 받았습니다.</h3></div> : (
          <form className="letterForm" onSubmit={submitStory}>
            <div className="letterWritingHeading"><label htmlFor="story-message">외삼춘 상담소에 보내는 사연</label>
              <p id="story-guide">사연은 이름·지역·직장 등 개인을 알아볼 수 있는 정보를 빼고 <mark>각색</mark>합니다.<br />
                소개 여부와 관계없이 <mark>일부 사연에는 이메일로 답장</mark>을 드립니다.</p>
            </div>
            <div className="letterWriting">
              <textarea id="story-message" name="story" required maxLength={5000} rows={9} aria-describedby="story-guide story-length story-form-error" onChange={event => setStoryLength(event.target.value.length)} />
              <p id="story-length" className="letterPublication">{storyLength.toLocaleString()} / 5,000자{storyLength >= 5000 ? " · 최대 글자 수에 도달했습니다." : ""}</p>
            </div>
            <div className="letterDetails">
              <div className="letterMeta">
                <label>닉네임 <span>선택</span><input name="nickname" maxLength={40} placeholder="익명" /></label>
                <label>연령대 <span>선택</span><select name="ageGroup" defaultValue=""><option value="">선택하지 않음</option><option>10대</option><option>20대</option><option>30대</option><option>40대</option><option>50대 이상</option></select></label>
                <label>성별 <span>선택</span><select name="gender" defaultValue=""><option value="">선택하지 않음</option><option>여성</option><option>남성</option><option>기타</option></select></label>
              </div>
              <label className="letterEmail">이메일 <span>선택</span><input name="email" type="email" maxLength={254} autoComplete="email" placeholder="답장받을 이메일 주소" /></label>
            </div>
            <div className="letterSubmitRow">
              <div><label className="letterCheck"><input type="checkbox" name="privacyConsent" required /><span><button type="button" onClick={() => setPrivacy("story")}>개인정보 처리 안내</button>를 확인하고 수집·이용에 동의합니다. (필수)</span></label><Sensitive story/></div>
              <button className="letterSend" type="submit" disabled={storyStatus === "sending"}>{storyStatus === "sending" ? "보내는 중…" : "사연 보내기"}<ArrowIcon /></button>
            </div>
            <input className="honeypot" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
            <p id="story-form-error" className="formError" role="alert">{storyStatus === "error" && !pendingStory ? storyError : ""}</p>
          </form>
        )}
      </section>

      {pendingStory && <StoryConfirmation busy={storyStatus === "sending"} error={storyError} onClose={() => { if (storyStatus !== "sending") { setPendingStory(null); setStoryError(""); setStoryStatus("idle"); } }} onSend={confirmStory} />}

      {testModalOpen && (
        <div className="testModalBackdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setTestModalOpen(false); }}>
          <section className="testModal" role="dialog" aria-modal="true" aria-labelledby="test-modal-title">
            <button className="testModalClose" type="button" onClick={() => setTestModalOpen(false)} aria-label="검사 안내 닫기">×</button>
            <p className="testModalEyebrow">PSYCHOLOGICAL TESTS</p>
            <h2 id="test-modal-title">심리검사 종류</h2>
            <TestCatalog/>
          </section>
        </div>
      )}

      {counselingModalOpen && (
        <div className="testModalBackdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCounselingModalOpen(false); }}>
          <section className="testModal counselingModal" role="dialog" aria-modal="true" aria-labelledby="counseling-modal-title">
            <button className="testModalClose" type="button" onClick={() => setCounselingModalOpen(false)} aria-label="상담 신청 안내 닫기">×</button>
              <>

                <h2 id="counseling-modal-title">상담·심리검사 신청</h2>
                <div className="applicationChoices">
                  <button style={!counselingOpen?{color:"#58554e",overflowWrap:"anywhere",opacity:1}:undefined} className={!counselingOpen ? "isUnavailable" : ""} type="button" disabled={!counselingOpen} onClick={() => { window.location.assign("/account?mode=login&apply=counseling") }}>
                    <strong>{counselingOpen ? "개인상담 신청하기" : "개인상담 · 접수 마감"}</strong>
                    <p>{counselingOpen ? "Google Meet 화상상담 · 60분" : notice(intake||unavailable,'counseling')}</p>
                    <small>{counselingOpen ? "80,000원" : ""}</small>
                    <ArrowIcon />
                  </button>
                  <button style={!assessmentOpen?{color:"#58554e",overflowWrap:"anywhere",opacity:1}:undefined} className={!assessmentOpen ? "isUnavailable" : ""} type="button" disabled={!assessmentOpen} onClick={() => { window.location.assign("/account?mode=login&apply=assessment") }}>
                    <strong>{assessmentOpen ? "심리검사 신청하기" : "심리검사 · 접수 마감"}</strong>
                    <p>{assessmentOpen ? "해석상담 · 단일 40분 / 기본 3종 및 맞춤형 80분" : notice(intake||unavailable,'assessment')}</p>
                    <small>{assessmentOpen ? "단일 검사 · 60,000원~" : ""}</small>
                    <ArrowIcon />
                  </button>
                </div>
                {access!=="member" && <p className="applyHint">상담과 심리검사는 <a href="/account?mode=signup"><strong>회원가입</strong></a> 후 신청할 수 있습니다.</p>}
              </>
          </section>
        </div>
      )}

      {privacyModalOpen && (
        <div className="testModalBackdrop privacyBackdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setPrivacy(null); }}>
          <section className="testModal privacyModal" role="dialog" aria-modal="true" aria-labelledby="privacy-modal-title">
            <button className="testModalClose" type="button" onClick={() => setPrivacy(null)} aria-label="개인정보 처리 안내 닫기">×</button>
            <p className="testModalEyebrow">PRIVACY</p>
            <h2 id="privacy-modal-title">개인정보 처리 안내</h2>
            {privacy==="all"?<>
              <h3>사연 보내기</h3><Privacy scope="story"/>
              <h3>회원가입</h3><Privacy scope="account"/>
              <h3>상담·심리검사 신청</h3><Privacy scope="application"/>
              <p className="privacyFootnote">방문 규모를 확인하기 위해 익명 쿠키를 사용합니다. IP 주소와 방문 경로는 저장하지 않습니다. 1년이 지난 익명 방문 기록은 다음 방문 집계 시 삭제합니다.</p>
            </>:privacy && <Privacy scope={privacy}/>}
            <button className="submitButton" type="button" onClick={() => setPrivacy(null)}>확인했습니다</button>
          </section>
        </div>
      )}

      {capacityModalOpen && (
        <div className="testModalBackdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCapacityModalOpen(false); }}>
          <section className="testModal capacityModal" role="dialog" aria-modal="true" aria-labelledby="capacity-modal-title">
            <button className="testModalClose" type="button" onClick={() => setCapacityModalOpen(false)} aria-label="상담 마감 안내 닫기">×</button>
            <p className="testModalEyebrow">COUNSELING NOTICE</p>
            <h2 id="capacity-modal-title">{intake===unavailable?'접수 상태 확인이 필요해요':'현재 신규 신청이 마감되었습니다.'}</h2>
            <p style={{overflowWrap:"anywhere",whiteSpace:'pre-line',lineHeight:1.75,wordBreak:'keep-all'}}>{notice(intake||unavailable,'both')}</p>
            <a style={{display:'inline-block',marginBlock:16,textDecoration:'underline'}} href="https://pf.kakao.com/_leZDX/chat" target="_blank" rel="noopener noreferrer">카카오톡 문의하기 ↗</a>
            <div className="capacityModalActions">
              <button className="capacityTodayButton" type="button" onClick={hideCapacityNoticeToday}>오늘 하루 동안 이 창을 열지 않습니다</button>
              <button className="submitButton" type="button" onClick={() => setCapacityModalOpen(false)}>확인</button>
            </div>
          </section>
        </div>
      )}

      <section id="support" className="audeSupport">
        <h2>자주 묻는 질문</h2>
        <details><summary>신청하면 바로 예약되나요?</summary><p>일정과 비용을 함께 확인한 뒤 예약이 확정됩니다.</p></details>
        <details><summary>사연을 보내면 개인상담도 신청되나요?</summary><p>사연은 익명 콘텐츠 접수용입니다. 개인상담은 <a href="#counseling">상담 안내</a>에서 신청해 주세요.</p></details>
        <details><summary>사연을 보내면 답장을 받을 수 있나요?</summary><p>이메일을 남겨 주시면 답장을 드릴 수 있습니다. 모든 사연에 답변드리기는 어렵습니다.</p></details>
        <a href={`mailto:${contactEmail}`}>이메일로 문의하기 ↗</a>
        <a href="https://pf.kakao.com/_leZDX/chat" target="_blank" rel="noreferrer">카카오톡 문의 ↗</a>
      </section>
      <footer>
        <div className="footerBrand"><strong>AUDE</strong><span>아우데 심리상담</span></div>
        <div><a href="#support">고객지원</a><button className="footerPrivacy" type="button" onClick={() => setPrivacy("all")}>개인정보 처리 안내</button></div>
        <div aria-label="사업자 정보" style={{ gridColumn: "1 / -1", borderTop: "1px solid rgba(128,128,128,.25)", paddingTop: 20, fontSize: 12, lineHeight: 1.9, color: "#86877f", textAlign: "left", overflowWrap: "anywhere" }}>
          <p style={{ margin: 0 }}>아우데 심리상담센터 | 대표 노재인 | 사업자등록번호 296-94-02291</p>
          <p style={{ margin: 0 }}>사업장 소재지: 충청북도 청주시 흥덕구 오송읍 오송생명5로 202</p>
          <p style={{ margin: 0 }}><a href="tel:01028491732" style={{ color: "inherit" }}>전화 010-2849-1732</a> | <a href={`mailto:${contactEmail}`} style={{ color: "inherit" }}>이메일 {contactEmail}</a></p>
        </div>
        <div style={{ gridColumn: "1 / -1" }}><p>© {new Date().getFullYear()} AUDE COUNSELING</p></div>
      </footer>
    </main>
  );
}

