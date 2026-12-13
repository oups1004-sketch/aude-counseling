import { useState } from "react";

type Props = {
  setup: boolean;
  busy: boolean;
  perform: (action: string, fields: object) => Promise<void>;
};

export default function RoomLogin({ setup, busy, perform }: Props) {
  const [invite, setInvite] = useState(false);
  const code = invite && !setup;
  return (
    <div className="roomLogin">
      {setup ? (
        <>
          <h3>다음부터 바로 로그인하기</h3>
          <p>한 번만 설정하면 입장 코드 없이 기존 대화를 이어갈 수 있어요.</p>
        </>
      ) : (
        <div className="roomModes">
          <button
            aria-pressed={!code}
            disabled={busy}
            onClick={() => setInvite(false)}
          >
            로그인
          </button>
          <button
            aria-pressed={code}
            disabled={busy}
            onClick={() => setInvite(true)}
          >
            입장 코드 사용
          </button>
        </div>
      )}
      <form
        key={code ? "invite" : "credentials"}
        onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          if (setup && fields.get("password") !== fields.get("confirm")) {
            const confirm = event.currentTarget.elements.namedItem(
              "confirm",
            ) as HTMLInputElement;
            confirm.setCustomValidity("두 비밀번호가 다릅니다.");
            confirm.reportValidity();
            confirm.setCustomValidity("");
            return;
          }
          if (code) void perform("enter", { code: fields.get("code") });
          else
            void perform(setup ? "setup" : "login", {
              name: fields.get("name"),
              password: fields.get("password"),
              remember: fields.has("remember"),
            });
        }}
      >
        {code ? (
          <>
            <p>
              처음 방문하셨거나 로그인 정보를 다시 설정할 때 센터에서 받은
              코드를 입력해 주세요.
            </p>
            <input
              aria-label="입장 코드"
              name="code"
              autoComplete="one-time-code"
              placeholder="입장 코드"
              required
              maxLength={32}
            />
          </>
        ) : (
          <>
            <label>
              아이디
              <input
                required
                name="name"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                minLength={4}
                maxLength={32}
                placeholder={
                  setup ? "영문·숫자 또는 . _ - 조합 4~32자" : "아이디"
                }
              />
            </label>
            <label>
              비밀번호
              <input
                type="password"
                required
                name="password"
                minLength={12}
                maxLength={128}
                autoComplete={setup ? "new-password" : "current-password"}
                placeholder={setup ? "12자 이상" : "비밀번호"}
              />
            </label>
            {setup && (
              <label>
                비밀번호 확인
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  name="confirm"
                />
              </label>
            )}
            <label className="roomRemember">
              <input type="checkbox" name="remember" />
              개인 기기에서 30일간 로그인 유지
            </label>
          </>
        )}
        <button className="roomPrimary" disabled={busy}>
          {code ? "코드로 입장" : setup ? "로그인 정보 저장" : "로그인"}
        </button>
      </form>
      {!code && (
        <p>
          기본 로그인 기간은 7일입니다. 다른 기기에서 로그인하면 이전 기기의
          접속이 종료됩니다.
        </p>
      )}
      {!setup && !code && (
        <p>
          처음이시면 ‘입장 코드 사용’을 선택하세요. 아이디나 비밀번호를 잊었다면
          센터에 코드 재발급을 요청하세요.
        </p>
      )}
    </div>
  );
}
