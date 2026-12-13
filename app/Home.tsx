"use client";

import { preload } from "react-dom";
import { FormEvent, useEffect, useRef, useState } from "react";
import "./story-letter.css";
import "./home-scroll.css";
import StoryConfirmation from "./StoryConfirmation";
import { revealHomeSections } from "./home-scroll";

const contactEmail = "oups1004@gmail.com";
const openChatUrl = "https://m.site.naver.com/2hPA6";

function ArrowIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
}

const testCategories = [
  {
    name: "기질·성격",
    tests: [
      ["TCI", "타고난 기질과 성장하며 형성된 성격 특성을 살펴봅니다."],
      ["MBTI", "에너지를 얻고 정보를 받아들이며 판단하고 생활하는 선호 방식을 알아봅니다."],
      ["NEO-PI", "성격을 다섯 가지 주요 특성과 세부 특성으로 나누어 폭넓게 이해합니다."],
    ],
  },
  {
    name: "정서·심리",
    tests: [
      ["MMPI", "현재의 정서 상태와 심리적 어려움, 성격적 특징을 폭넓게 이해합니다."],
      ["SCT", "미완성 문장을 완성하며 자신과 관계, 가족, 미래에 관한 생각을 살펴봅니다."],
    ],
  },
  {
    name: "진로·학습",
    tests: [
      ["Strong", "다양한 활동과 직업에 대한 흥미를 살펴보고 진로 탐색의 방향을 찾습니다."],
      ["U&I", "학습 과정에서 나타나는 성격과 행동 특성, 공부 방법을 살펴봅니다."],
    ],
  },
  {
    name: "심층·투사",
    tests: [
      ["TAT", "그림을 보고 만든 이야기를 통해 관계 경험과 내면의 욕구·갈등을 탐색합니다."],
      ["Rorschach", "잉크반점에 대한 반응을 바탕으로 사고와 정서, 현실을 경험하는 방식을 종합적으로 살펴봅니다."],
      ["HTP", "집·나무·사람 그림을 통해 자기상과 관계 경험, 정서적 특징을 탐색합니다."],
      ["KFD", "가족이 무언가를 하는 그림을 통해 가족관계에 대한 개인의 경험과 인식을 살펴봅니다."],
    ],
  },
] as const;

import { singleAssessmentTests } from "./prices";

export default function Home({journal,graduated}:{journal:React.ReactNode;graduated:boolean}) {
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
  const [counselingStatus, setCounselingStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [activeTestCategory, setActiveTestCategory] = useState(0);
  const [counselingModalOpen, setCounselingModalOpen] = useState(false);
  const [applicationType, setApplicationType] = useState<"choice" | "counseling" | "assessment">("choice");
  const [selectedAssessmentPackage, setSelectedAssessmentPackage] = useState<"single" | "basic" | "deep" | "">("");
  const [assessmentCatalogOpen, setAssessmentCatalogOpen] = useState(false);
  const [capacityModalOpen, setCapacityModalOpen] = useState(false);
  const [counselingOpen, setCounselingOpen] = useState(true);
  const [assessmentOpen, setAssessmentOpen] = useState(true);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);

  useEffect(() => {
    if (home.current) return revealHomeSections(home.current);
  }, []);

  useEffect(() => {
    if (storyStatus !== "sent") return;
    storySuccess.current?.focus({ preventScroll: true });
    storySuccess.current?.scrollIntoView({ block: "center", behavior: "instant" });
  }, [storyStatus]);

  useEffect(() => {
    void fetch("/api/visits", { method: "POST" }).catch(() => undefined);
    fetch("/api/counseling-status", { cache: "no-store" })
      .then((response) => response.json())
      .then(({ counselingOpen: counseling, assessmentOpen: assessment }) => {
        const isOpen = counseling !== false;
        const isAssessmentOpen = assessment !== false;
        setCounselingOpen(isOpen);
        setAssessmentOpen(isAssessmentOpen);
        const today = new Date().toLocaleDateString("en-CA");
        if (!isOpen && !isAssessmentOpen && localStorage.getItem("aude-capacity-notice-hidden") !== today) setCapacityModalOpen(true);
      })
      .catch(() => undefined);

    const showCapacityNotice = () => setCapacityModalOpen(true);
    window.addEventListener("aude-counseling-closed", showCapacityNotice);
    return () => window.removeEventListener("aude-counseling-closed", showCapacityNotice);
  }, []);

  useEffect(() => {
    if (!testModalOpen && !counselingModalOpen && !capacityModalOpen && !privacyModalOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setTestModalOpen(false);
      setCounselingModalOpen(false);
      setCapacityModalOpen(false);
      setPrivacyModalOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [testModalOpen, counselingModalOpen, capacityModalOpen, privacyModalOpen]);

  function openCounselingForm() {
    setAccess(document.body.dataset.access || "");
    if (!counselingOpen && !assessmentOpen) return setCapacityModalOpen(true);
    openGuestForm();
  }

  useEffect(() => {
    setAccess(document.body.dataset.access || "");
    const query=new URLSearchParams(window.location.search);
    if (document.body.dataset.access==="guest" && query.get("guest")==="1") {
      window.history.replaceState(null,"","/#counseling");
      openGuestForm();
      const selected=query.get("apply");
      if(selected==="assessment"||selected==="counseling") setApplicationType(selected);
      else setAccess("fallback");
    }
  }, []);
  function openGuestForm() {
    if (!counselingOpen && !assessmentOpen) return setCapacityModalOpen(true);
    setApplicationType("choice");
    setCounselingStatus("idle");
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
        body: JSON.stringify(payload),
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
      privacyConsent: data.get("privacyConsent") === "on",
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

  async function submitCounseling(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setCounselingStatus("sending");
    const payload = {
      type: "counseling",
      name: String(data.get("name") || ""),
      ageGroup: String(data.get("ageGroup") || ""),
      contact: String(data.get("contact") || ""),
      service: "개인상담",
      preferredTime: String(data.get("preferredTime") || ""),
      reason: String(data.get("reason") || ""),
      website: String(data.get("website") || ""),
    };
    try {
      await sendSubmission(payload);
      form.reset();
      setCounselingStatus("sent");
    } catch {
      setCounselingStatus("error");
    }
  }

  async function submitAssessment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const requestedTests = data.getAll("requestedTests").map(String);
    const assessmentPackage = String(data.get("assessmentPackage") || "");
    if (!assessmentPackage || (selectedAssessmentPackage === "single" && requestedTests.length === 0)) {
      setCounselingStatus("error");
      return;
    }
    setCounselingStatus("sending");
    try {
      await sendSubmission({
        type: "counseling",
        name: String(data.get("name") || ""),
        ageGroup: String(data.get("ageGroup") || ""),
        contact: String(data.get("contact") || ""),
        service: "심리검사·해석상담",
        assessmentPackage,
        requestedTests: requestedTests.join(", "),
        preferredTime: String(data.get("preferredTime") || ""),
        reason: String(data.get("reason") || ""),
        website: String(data.get("website") || ""),
      });
      form.reset();
      setCounselingStatus("sent");
    } catch {
      setCounselingStatus("error");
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
          <div className="hero-scroll-image" aria-hidden="true" />
          <div className="heroCopy">
            <p className="eyebrow">AUDE · 용기를 내다</p>
            <h1>용기는,<br />내 이야기를 꺼내는 데서<br />시작됩니다.</h1>
            <p className="heroText">관계와 감정, 진로에 관한 고민을 온라인으로 나눕니다.</p>
            <div className="heroActions">
              <a className="primaryButton heroChoice" href="#story">
                <span className="heroChoiceCopy"><small>STORY</small><strong>익명으로 사연 보내기</strong></span><ArrowIcon />
              </a>
              <button className={`secondaryButton heroChoice${counselingOpen || assessmentOpen ? "" : " isDisabled"}`} type="button" aria-disabled={!counselingOpen && !assessmentOpen} onClick={() => counselingOpen || assessmentOpen ? document.getElementById("counseling")?.scrollIntoView({behavior:"smooth"}) : setCapacityModalOpen(true)}>
                <span className="heroChoiceCopy"><small>COUNSELING</small><strong>{counselingOpen ? "온라인 상담 신청하기" : assessmentOpen ? "심리검사 신청하기" : "현재 신청 마감"}</strong></span><ArrowIcon />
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
          <p>아우데는 심리학을 바탕으로 사람과 마음, 그리고 삶을 탐구하는 공간입니다.</p>
          <p>전문적인 심리상담과 심리검사부터 마음과 삶에 관한 다양한 콘텐츠까지, 심리학이 우리의 일상 속에서 의미 있게 쓰일 수 있는 방법을 고민합니다.</p>
          <p>우리는 자신을 이해하는 일이 새로운 선택의 시작이 될 수 있다고 믿습니다. 그리고 그 선택에 아우데가 작은 용기를 더할 수 있기를 바랍니다.</p>
          <div className="aboutLinks"><a href="#counseling">상담과 심리검사 ↗</a><a href="#journal">저널 읽기 ↗</a></div>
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
            <p>관계에서 되풀이되는 어려움과 그때마다 드는 감정을 함께 살펴봅니다. 비슷한 순간이 다시 찾아오면 어떻게 하고 싶은지도 이야기합니다.</p>
            <strong>60분 · 80,000원</strong>
            <p>대학생·대학원생 재학증명서 제출 시 70,000원</p>
            <p>3회기 이상 진행 시 심리검사비 무료</p>
            <p>대면상담은 <a href={`mailto:${contactEmail}?subject=대면상담%20문의`}>개별 문의 ↗</a></p>
            <button className="testModalTrigger" type="button" onClick={()=>guide.current?.showModal()}>상담 진행 방식 살펴보기 <ArrowIcon /></button>
          </article>
          <article id="assessment" className="assessmentService">
            <span>02</span>
            <h3>심리검사·해석상담</h3>
            <p>성격이나 진로 등 궁금한 주제에 맞춰 검사를 선택합니다. 해석상담에서는 검사 결과를 일상에서 겪은 경험과 연결해 봅니다.</p>
            <strong>단일 검사 · {singleAssessmentTests[0][1]}~</strong>
            <p className="testDuration">검사 1종당 해석상담 <b>40분</b></p>
            <p>요약 해석본 제공</p>
            <p>단일 검사 · 패키지 · 맞춤형 검사</p>
            <button className="testModalTrigger" type="button" onClick={() => setTestModalOpen(true)}>검사 종류 살펴보기 <ArrowIcon /></button>
          </article>
        </div>
        <dialog ref={guide} className="audeGuide" aria-labelledby="guideTitle">
          <button className="testModalClose" type="button" onClick={()=>guide.current?.close()} aria-label="닫기">×</button>
          <h3 id="guideTitle">개인상담 진행 방식</h3>
          <ol className="consultSteps">
            <li><b>회원가입 · 로그인</b><span>휴대전화 번호로 로그인</span></li>
            <li><b>개인상담 신청</b><span>상담 주제와 희망 시간 작성</span></li>
            <li><b>일정 조율</b><span>내 상담실에서 상담자와 1:1 대화</span></li>
            <li><b>예약 확정</b><span>상담 일시와 비용 확인</span></li>
            <li><b>화상상담 60분</b><span>내 상담실에서 Google Meet 입장</span></li>
          </ol>
          {access==="guest" && <details><summary>지금 비회원으로 신청한다면?</summary><p>신청 후 화면에 표시되는 오픈채팅에서 일정을 정하고, 안내받은 Google Meet 링크로 입장해 주세요.</p></details>}
          <button type="button" className="guideApply" onClick={()=>{guide.current?.close();openCounselingForm()}}>상담 신청하기 <ArrowIcon /></button>
        </dialog>
        <div className="counselingCta">
          <div className="counselingCtaInner">
            <button className={`counselingApplyButton${counselingOpen || assessmentOpen ? "" : " isDisabled"}`} type="button" aria-disabled={!counselingOpen && !assessmentOpen} onClick={openCounselingForm}>{counselingOpen ? "상담 신청하기" : assessmentOpen ? "심리검사 신청하기" : "현재 신청 마감"} <ArrowIcon /></button>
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
            <div><dt>학력</dt><dd>한국교원대학교 교육학사<br />한국교원대학교 일반대학원 상담심리전공 <span>{graduated?"석사 졸업":"석사 졸업 예정"}</span></dd></div>
            <div><dt>경력</dt><dd><b>現</b> 대학상담센터 상담자<br /><b>前</b> 고등학교 진로·진학상담부장</dd></div>
            <div><dt>자격</dt><dd>전문상담교사 1급<br />상담심리사 2급 (한국상담심리학회)<br />청소년상담사 2급 (여성가족부)<br />독서심리상담사 1급 (한국산업인력진흥원)</dd></div>
            <div><dt>상담 관점</dt><dd>아들러 심리학 · 내러티브 상담</dd></div>
        </dl>
      </section>

      {journal}
      <section className="storyLetter section" id="story" aria-labelledby="story-title">
        <div className="letterHeading">
          <div><p className="sectionNumber">05 / SEND YOUR STORY</p><h2 id="story-title">마음에 걸린 이야기를<br />보내주세요.</h2></div>
          <div className="letterWelcome">
            <svg className="letterSketch" viewBox="0 0 132 94" fill="none" aria-hidden="true" focusable="false">
              <ellipse cx="66" cy="83" rx="48" ry="4" fill="currentColor" opacity=".07" />
              <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 36 63 10 113 34 111 77 20 79Z" fill="#f4ede1" strokeWidth="1.3" />
                <path d="m32 43-2-24 65-3 3 29" fill="#fffdf7" strokeWidth="1.3" />
                <path d="m42 28 40-2m-39 10 31-1" opacity=".42" />
                <path d="m18 37 47 28 47-30M21 77l31-25m58 24L80 53" strokeWidth="1.4" />
                <path d="m23 80 85-2M16 39l2 36" opacity=".25" />
              </g>
            </svg>
            <p id="story-publication-note" className="letterInvitation">이름·지역·직장 등 개인을 알아볼 수 있는 정보는 빼고 사연을 각색합니다.</p>
          </div>
        </div>
        {storyStatus === "sent" ? <div className="letterSuccess" role="status"><h3 ref={storySuccess} tabIndex={-1}>사연을 잘 받았습니다.</h3></div> : (
          <form className="letterForm" onSubmit={submitStory}>
            <div className="letterWriting">
              <div className="letterWritingHeading"><label htmlFor="story-message">외삼춘 상담소에 보내는 사연</label></div>
              <textarea id="story-message" name="story" required maxLength={5000} rows={9} placeholder="사연을 적어 주세요." aria-describedby="story-publication-note story-length story-form-error" onChange={event => setStoryLength(event.target.value.length)} />
              <p id="story-length" className="letterPublication">{storyLength.toLocaleString()} / 5,000자{storyLength >= 5000 ? " · 최대 글자 수에 도달했습니다." : ""}</p>
            </div>
            <div className="letterDetails">
              <div className="letterMeta">
                <label>닉네임 <span>선택</span><input name="nickname" maxLength={40} placeholder="익명" /></label>
                <label>연령대 <span>선택</span><select name="ageGroup" defaultValue=""><option value="">선택하지 않음</option><option>10대</option><option>20대</option><option>30대</option><option>40대</option><option>50대 이상</option></select></label>
                <label>성별 <span>선택</span><select name="gender" defaultValue=""><option value="">선택하지 않음</option><option>여성</option><option>남성</option><option>기타</option></select></label>
              </div>
              <label className="letterEmail">이메일 <span>선택</span><input name="email" type="email" maxLength={254} autoComplete="email" placeholder="답장을 원하시면 입력해 주세요" /></label>
            </div>
            <div className="letterSubmitRow">
              <div><label className="letterCheck"><input type="checkbox" name="privacyConsent" required /><span><button type="button" onClick={() => setPrivacyModalOpen(true)}>개인정보 처리 안내</button>를 확인했습니다. (필수)</span></label></div>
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
            <div className="testTabs" role="tablist" aria-label="심리검사 영역">
              {testCategories.map((category, index) => (
                <button key={category.name} type="button" role="tab" aria-selected={activeTestCategory === index} className={activeTestCategory === index ? "active" : ""} onClick={() => setActiveTestCategory(index)}>
                  {category.name}
                </button>
              ))}
            </div>
            <div className="testModalList" role="tabpanel">
              {testCategories[activeTestCategory].tests.map(([name, description]) => (
                <details key={name}>
                  <summary><strong>{name}</strong><span aria-hidden="true">＋</span></summary>
                  <p>{description}</p>
                </details>
              ))}
            </div>
            {activeTestCategory === 3 && <p className="testModalNote">투사검사는 진행 방식과 실시 환경을 별도로 협의합니다.</p>}
            <p className="testModalFootnote">검사에 따라 진행 방식과 소요 시간, 비용이 달라질 수 있습니다.</p>
          </section>
        </div>
      )}

      {counselingModalOpen && (
        <div className="testModalBackdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCounselingModalOpen(false); }}>
          <section className="testModal counselingModal" role="dialog" aria-modal="true" aria-labelledby="counseling-modal-title">
            <button className="testModalClose" type="button" onClick={() => setCounselingModalOpen(false)} aria-label="상담 신청 안내 닫기">×</button>
            {applicationType === "choice" ? (
              <>
                <p className="testModalEyebrow">START WITH AUDE</p>
                <h2 id="counseling-modal-title">상담·심리검사 신청</h2>
                <div className="applicationChoices">
                  <button className={!counselingOpen ? "isUnavailable" : ""} type="button" disabled={!counselingOpen} onClick={() => { if(access!=="fallback") return window.location.assign("/account?mode=login&apply=counseling"); setApplicationType("counseling"); setCounselingStatus("idle"); }}>
                    <strong>{counselingOpen ? "개인상담 신청하기" : "현재 상담 신청 마감"}</strong>
                    <p>{counselingOpen ? "Google Meet 화상상담 · 60분" : "현재 새로운 개인상담 신청을 잠시 받고 있지 않습니다."}</p>
                    <small>{counselingOpen ? "80,000원" : "상담 가능 인원이 생기면 다시 열겠습니다."}</small>
                    <ArrowIcon />
                  </button>
                  <button className={!assessmentOpen ? "isUnavailable" : ""} type="button" disabled={!assessmentOpen} onClick={() => { if(access!=="fallback") return window.location.assign("/account?mode=login&apply=assessment"); setApplicationType("assessment"); setSelectedAssessmentPackage(""); setAssessmentCatalogOpen(false); setCounselingStatus("idle"); }}>
                    <strong>{assessmentOpen ? "심리검사 신청하기" : "현재 심리검사 신청 마감"}</strong>
                    <p>{assessmentOpen ? "단일 검사 1종당 해석상담 40분" : "현재 새로운 심리검사 신청을 잠시 받고 있지 않습니다."}</p>
                    <small>{assessmentOpen ? "단일 검사 · 60,000원~" : "신청 가능 시 다시 안내하겠습니다."}</small>
                    <ArrowIcon />
                  </button>
                </div>
                {access!=="member" && <p className="applyHint">{access==="fallback"?"비회원 신청":<>상담과 심리검사는 <a href="/account?mode=signup"><strong>회원가입</strong></a> 후 신청할 수 있습니다.</>}</p>}
              </>
            ) : (
              <>
                <button className="applicationBack" type="button" onClick={() => { setApplicationType("choice"); setCounselingStatus("idle"); }}>← 신청 유형 다시 선택</button>
                <p className="testModalEyebrow">{applicationType === "counseling" ? "PERSONAL COUNSELING" : "PSYCHOLOGICAL ASSESSMENT"}</p>
                <h2 id="counseling-modal-title">{applicationType === "counseling" ? <>개인상담<br />신청하기</> : <>심리검사<br />신청하기</>}</h2>

                {applicationType === "counseling" ? (
                  <>
                    <div className="requestPrices" aria-label="개인상담 비용">
                      <article><span>개인상담</span><strong>80,000원</strong><small>온라인 · 60분</small></article>
                      <article><span>대학생·대학원생 개인상담</span><strong>70,000원</strong><small>재학증명서 인증 시 · 온라인 60분</small></article>
                    </div>
                    <p className="requestPriceNote">3회기 이상 진행 시 심리검사비가 무료입니다.<br />대학생·대학원생 할인은 상담 시작 전 유효한 재학증명서를 확인한 경우 적용됩니다.</p>
                  </>
                ) : null}

                {applicationType === "assessment" && (
                  <div className="assessmentCatalogWrap">
                    <button className="assessmentCatalogTrigger" type="button" aria-expanded={assessmentCatalogOpen} onClick={() => setAssessmentCatalogOpen(!assessmentCatalogOpen)}>
                      <span><small>PSYCHOLOGICAL TESTS</small><strong>검사 종류 살펴보기</strong></span>
                      <b aria-hidden="true">{assessmentCatalogOpen ? "−" : "+"}</b>
                    </button>
                    {assessmentCatalogOpen && (
                      <div className="assessmentCatalog">
                        <div className="testTabs" role="tablist" aria-label="심리검사 영역">
                          {testCategories.map((category, index) => (
                            <button key={category.name} type="button" role="tab" aria-selected={activeTestCategory === index} className={activeTestCategory === index ? "active" : ""} onClick={() => setActiveTestCategory(index)}>{category.name}</button>
                          ))}
                        </div>
                        <div className="testModalList" role="tabpanel">
                          {testCategories[activeTestCategory].tests.map(([name, description]) => (
                            <details key={name}><summary><strong>{name}</strong><span aria-hidden="true">＋</span></summary><p>{description}</p></details>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {counselingStatus === "sent" ? (
                  <div className="requestSuccess" role="status">
                    <span>신청서가 정상적으로 접수되었습니다.</span>
                    <strong>일정 안내를 위해 오픈채팅으로 들어와 주세요.</strong>
                    <p>오픈채팅 입장 후 신청서에 적은 이름을 남겨주시면 확인해 드립니다.</p>
                    <a className="openChatButton" href={openChatUrl} target="_blank" rel="noreferrer">
                      카카오톡 오픈채팅으로 이동하기 <ArrowIcon />
                    </a>
                    <div className="openChatQr">
                      <img src="/aude-open-chat-qr.jpg" alt="아우데 심리상담 카카오톡 오픈채팅 QR코드" width="357" height="357" />
                      <small>PC에서 신청하셨다면 휴대폰 카메라로 QR코드를 촬영해 주세요.</small>
                    </div>
                    <button className="applicationBack successCloseButton" type="button" onClick={() => setCounselingModalOpen(false)}>완료하고 닫기</button>
                  </div>
                ) : applicationType === "counseling" ? (
                  <form className="requestForm" onSubmit={submitCounseling}>
                    <div className="requestFormGrid">
                      <label><span>이름</span><input name="name" required maxLength={40} autoComplete="name" placeholder="정식 이름을 입력해 주세요" /></label>
                      <label><span>연령대</span><select name="ageGroup" required defaultValue=""><option value="" disabled>선택해 주세요</option><option>10대</option><option>20대</option><option>30대</option><option>40대</option><option>50대 이상</option></select></label>
                      <label><span>연락처</span><input name="contact" required maxLength={80} placeholder="전화번호 또는 이메일" /></label>
                    </div>
                    <label><span>희망 요일·시간</span><input name="preferredTime" required maxLength={100} placeholder="예: 평일 저녁 7시 이후" /></label>
                    <label><span>간단한 신청 이유 <small>선택 · 200자 이내</small></span><textarea name="reason" rows={3} maxLength={200} placeholder="자세한 이야기는 상담에서 안전하게 나눌 수 있어요." /></label>
                    <label className="check"><input type="checkbox" required /><span><button className="textButton" type="button" onClick={() => setPrivacyModalOpen(true)}>개인정보 처리 안내</button>를 확인하고 접수에 동의합니다. (필수)</span></label>
                    <input className="honeypot" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
                    <button className="submitButton requestMailButton" type="submit" disabled={counselingStatus === "sending"}>{counselingStatus === "sending" ? "접수하는 중…" : "개인상담 신청서 보내기"} {counselingStatus !== "sending" && <ArrowIcon />}</button>
                    {counselingStatus === "error" && <p className="formError" role="alert">잠시 접수하지 못했습니다. 내용을 보관한 뒤 잠시 후 다시 시도해 주세요.</p>}
                  </form>
                ) : (
                  <form className="requestForm assessmentForm" onSubmit={submitAssessment}>
                    <div className="requestFormGrid">
                      <label><span>이름</span><input name="name" required maxLength={40} autoComplete="name" placeholder="정식 이름을 입력해 주세요" /></label>
                      <label><span>연령대</span><select name="ageGroup" required defaultValue=""><option value="" disabled>선택해 주세요</option><option>10대</option><option>20대</option><option>30대</option><option>40대</option><option>50대 이상</option></select></label>
                      <label><span>연락처</span><input name="contact" required maxLength={80} placeholder="전화번호 또는 이메일" /></label>
                      <label><span>희망 요일·시간</span><input name="preferredTime" required maxLength={100} placeholder="예: 토요일 오전" /></label>
                    </div>
                    <fieldset className="packageChoices">
                      <legend>검사 패키지 선택 <small>필수</small></legend>
                      <div>
                        <label><input type="radio" name="assessmentPackage" value="단일 심리검사 · 60,000원부터" checked={selectedAssessmentPackage === "single"} onChange={() => setSelectedAssessmentPackage("single")} /><span><strong>단일 심리검사</strong><b>60,000원부터</b><small>검사 1종 · 40분 해석상담 · 검사에 따라 60,000~90,000원</small></span></label>
                        <label><input type="radio" name="assessmentPackage" value="기본 성격검사 · 140,000원" checked={selectedAssessmentPackage === "basic"} onChange={() => setSelectedAssessmentPackage("basic")} /><span><strong>기본 성격검사</strong><b>140,000원</b><small>MMPI-2 + TCI + SCT · 80분 해석상담</small></span></label>
                        <label><input type="radio" name="assessmentPackage" value="맞춤형 검사 · 비용 별도 안내" checked={selectedAssessmentPackage === "deep"} onChange={() => setSelectedAssessmentPackage("deep")} /><span><strong>맞춤형 검사</strong><b>비용 별도 안내</b><small>신청 내용을 바탕으로 필요한 검사 구성 · 진행 전 비용 안내</small></span></label>
                      </div>
                    </fieldset>
                    {selectedAssessmentPackage === "single" && (
                      <fieldset className="assessmentChecks singleTestChoices">
                        <legend>희망하는 단일검사 <small>1종 선택</small></legend>
                        <div>
                          {singleAssessmentTests.map(([name, price]) => (
                            <label key={name}><input type="radio" name="requestedTests" value={`${name} · ${price}`} /><span><strong>{name}</strong><small>{price}</small></span></label>
                          ))}
                        </div>
                      </fieldset>
                    )}
                    {selectedAssessmentPackage === "basic" && (
                      <div className="packageDetail">
                        <input type="hidden" name="requestedTests" value="MMPI-2, TCI, SCT" />
                        <p><strong>MMPI-2</strong><span>현재의 정서 상태와 심리적 어려움을 폭넓게 살펴봅니다.</span></p>
                        <p><strong>TCI</strong><span>타고난 기질과 성장하며 형성된 성격 특성을 이해합니다.</span></p>
                        <p><strong>SCT</strong><span>자신·관계·가족·미래에 관한 내면의 생각을 탐색합니다.</span></p>
                        <div>세 검사는 정서 상태, 성격의 구조, 말로 다 표현되지 않은 내면을 서로 보완적으로 이해하도록 구성했습니다.</div>
                        <div className="packageFixedPrice"><strong>140,000원 패키지</strong><span>80분 해석상담 · 요약 해석본 포함</span></div>
                      </div>
                    )}
                    {selectedAssessmentPackage === "deep" && (
                      <div className="packageDetail deepPackageDetail">
                        <input type="hidden" name="requestedTests" value="상담자 맞춤 구성 · 검사 종류와 비용 별도 안내" />
                        <strong>어떤 검사를 받아야 할지 몰라도 괜찮습니다.</strong>
                        <p>궁금한 점이나 현재의 어려움을 남겨주시면, 필요한 검사와 해석상담을 안내드립니다.</p>
                        <small>MMPI-2·TCI·SCT·MBTI 등의 객관검사와 HTP·KFD·TAT·Rorschach 등의 투사검사 가운데 목적에 맞는 검사를 안내합니다.</small>
                        <div className="packageFixedPrice"><strong>비용 별도 안내</strong><span>검사 종류와 비용은 진행 전 안내드립니다.</span></div>
                      </div>
                    )}
                    <label><span>심리검사를 신청하는 이유 <small>필수 · 500자 이내</small></span><textarea name="reason" required rows={4} maxLength={500} placeholder="현재 궁금한 점이나 검사를 통해 이해하고 싶은 부분을 적어주세요." /></label>
                    <label className="check"><input type="checkbox" required /><span><button className="textButton" type="button" onClick={() => setPrivacyModalOpen(true)}>개인정보 처리 안내</button>를 확인하고 접수에 동의합니다. (필수)</span></label>
                    <input className="honeypot" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
                    <button className="submitButton requestMailButton" type="submit" disabled={counselingStatus === "sending"}>{counselingStatus === "sending" ? "접수하는 중…" : "심리검사 신청서 보내기"} {counselingStatus !== "sending" && <ArrowIcon />}</button>
                    {counselingStatus === "error" && <p className="formError" role="alert">검사 패키지와 필요한 검사 선택을 확인한 뒤 다시 시도해 주세요.</p>}
                  </form>
                )}
                <button className="textButton privacyOpenButton" type="button" onClick={() => setPrivacyModalOpen(true)}>개인정보 처리 안내 보기</button>
              </>
            )}
          </section>
        </div>
      )}

      {privacyModalOpen && (
        <div className="testModalBackdrop privacyBackdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setPrivacyModalOpen(false); }}>
          <section className="testModal privacyModal" role="dialog" aria-modal="true" aria-labelledby="privacy-modal-title">
            <button className="testModalClose" type="button" onClick={() => setPrivacyModalOpen(false)} aria-label="개인정보 처리 안내 닫기">×</button>
            <p className="testModalEyebrow">PRIVACY</p>
            <h2 id="privacy-modal-title">개인정보 처리 안내</h2>
            <div className="privacyCopy">
              <p><strong>수집 항목</strong><span>상담·심리검사 신청 시 이름·연령대·연락처·희망 일정·신청 내용, 사연 보내기 시 닉네임·연령대·성별·이메일(선택)·사연 내용</span></p>
              <p><strong>이용 목적</strong><span>상담 및 사연 접수 확인, 일정 안내와 답변. 선택한 이메일 주소는 사연 답장을 위해 이용합니다.</span></p>
              <p><strong>보유 기간</strong><span>이용 목적 달성 후 지체 없이 파기합니다. 관계 법령에 따라 보관이 필요한 경우에는 해당 기간 동안 보관합니다.</span></p>
              <p><strong>보관 방식</strong><span>접수 내용은 접근이 제한된 관리 시스템에 보관하며, 상담 진행과 답변을 위한 목적으로만 확인합니다.</span></p>
              <p><strong>동의 거부</strong><span>개인정보 제공에 동의하지 않을 수 있으나, 접수와 답변이 제한될 수 있습니다.</span></p>
            </div>
            <p className="privacyFootnote">방문 규모를 확인하기 위해 익명 쿠키를 사용하며, 같은 브라우저의 재방문을 중복 집계하지 않습니다. IP 주소와 방문 경로는 저장하지 않습니다. 1년이 지난 익명 방문 기록은 다음 방문 집계 시 삭제합니다. 사연 보내기는 ‘외삼춘 상담소’ 유튜브·인스타그램 등 콘텐츠에서 소개될 수 있다는 점에 동의한 경우에만 접수됩니다. 소개 시에는 이름, 지역, 직장 등 개인을 알아볼 수 있는 정보는 삭제하거나 변경합니다.</p>
            <button className="submitButton" type="button" onClick={() => setPrivacyModalOpen(false)}>확인했습니다</button>
          </section>
        </div>
      )}

      {capacityModalOpen && (
        <div className="testModalBackdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCapacityModalOpen(false); }}>
          <section className="testModal capacityModal" role="dialog" aria-modal="true" aria-labelledby="capacity-modal-title">
            <button className="testModalClose" type="button" onClick={() => setCapacityModalOpen(false)} aria-label="상담 마감 안내 닫기">×</button>
            <p className="testModalEyebrow">COUNSELING NOTICE</p>
            <h2 id="capacity-modal-title">현재 상담 인원이<br />모두 찼습니다.</h2>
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
        <details><summary>대학생·대학원생 할인은 어떻게 받나요?</summary><p>상담 시작 전 유효한 재학증명서를 확인하면 개인상담 60분에 7만 원이 적용됩니다.</p></details>
        <details><summary>사연을 보내면 개인상담도 신청되나요?</summary><p>사연은 익명 콘텐츠 접수용입니다. 개인상담은 <a href="#counseling">상담 안내</a>에서 신청해 주세요.</p></details>
        <details><summary>사연을 보내면 답장을 받을 수 있나요?</summary><p>이메일을 남겨 주시면 답장을 드릴 수 있습니다. 모든 사연에 답변드리기는 어렵습니다.</p></details>
        <a href={`mailto:${contactEmail}`}>이메일로 문의하기 ↗</a>
      </section>
      <footer>
        <div className="footerBrand"><strong>AUDE</strong><span>아우데 심리상담</span></div>
        <div><a href="#support">고객지원</a><button className="footerPrivacy" type="button" onClick={() => setPrivacyModalOpen(true)}>개인정보 처리 안내</button></div>
        <div aria-label="사업자 정보" style={{ gridColumn: "1 / -1", borderTop: "1px solid rgba(128,128,128,.25)", paddingTop: 20, fontSize: 12, lineHeight: 1.9, color: "#86877f", textAlign: "left", overflowWrap: "anywhere" }}>
          <p style={{ margin: 0 }}>아우데 심리상담센터 | 대표 노재인 | 사업자등록번호 296-94-02291</p>
          <p style={{ margin: 0 }}>사업장 소재지: 충청북도 청주시 흥덕구 오송읍 오송생명5로 202</p>
          <p style={{ margin: 0 }}><a href="tel:01048691732" style={{ color: "inherit" }}>전화 010-4869-1732</a> | <a href={`mailto:${contactEmail}`} style={{ color: "inherit" }}>이메일 {contactEmail}</a></p>
        </div>
        <div style={{ gridColumn: "1 / -1" }}><p>© {new Date().getFullYear()} AUDE COUNSELING</p><p>본 사이트의 내용은 의료적 진단이나 치료를 대체하지 않습니다.</p></div>
      </footer>
    </main>
  );
}
