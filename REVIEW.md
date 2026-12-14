# AIFFEL Campus Agent Code Review Templete
- 개발자 : 이화송
- 리뷰어 : 최요셉

# ART(Agent Review Template)
[x]  **1. 원하는 기능이 의도한 대로 동작하나요?**
- 요청(프롬프트)한 기능이 정상적으로 구현되었는지?
  - PRD.md의 플레이 흐름(튜토리얼 → 카운트다운 → 30초 본게임 → FINISH 연출 → 결과 → 점수 기록)이 순서대로 동작합니다.
  - 쓰레기는 왼쪽, 비품과 분실물은 오른쪽으로 분류되고, 정답 +1점, 분실물 +10점, 오답과 카드 시간 초과(1.5초)는 남은 시간 −1초로 처리됩니다.
  - 튜토리얼에서 틀리면 같은 카드로 다시 안내하고, 시작 화면에서 게임 시작을 누르면 튜토리얼 없이 바로 카운트다운으로 넘어갑니다.
  - 오답을 연속으로 내서 남은 시간을 0으로 만들어도 0.0초에서 멈추고 FINISH로 끝납니다. 점수는 0점 아래로 내려가지 않습니다.
  - 방향키, 구역 클릭, 카드 드래그로 모두 분류할 수 있고, 휴대폰 화면(375×812)에서도 레이아웃과 스와이프가 동작합니다.
  - 최고 점수와 최근 기록이 브라우저(localStorage)에 저장되어 점수 기록 화면에 표시됩니다.
- 실제 실행 화면/결과물을 캡처하여 근거로 첨부

| 시작 화면 | 튜토리얼(쓰레기) | 튜토리얼(분실물) |
| --- | --- | --- |
| ![시작 화면](Review_fig/01_start.jpg) | ![튜토리얼 쓰레기 카드](Review_fig/02_tutorial_trash.jpg) | ![튜토리얼 분실물 카드](Review_fig/03_tutorial_lost.jpg) |

| 카운트다운 | 본게임(카드 타이머) | 시간 초과 패널티 |
| --- | --- | --- |
| ![카운트다운](Review_fig/04_countdown.jpg) | ![본게임 카드 타이머](Review_fig/05_play_card_timer.jpg) | ![시간 초과 패널티](Review_fig/06_play_timeout_penalty.jpg) |

| FINISH 연출 | 결과 화면 | 점수 기록 |
| --- | --- | --- |
| ![FINISH 연출](Review_fig/07_finish.jpg) | ![결과 화면](Review_fig/08_result.jpg) | ![점수 기록](Review_fig/09_records.jpg) |

| 휴대폰 화면 |
| --- |
| ![휴대폰 화면](Review_fig/10_mobile.jpg) |

[x]  **2. 보안 검토를 수행했나요?**
- API 키, 비밀번호 등 민감 정보가 코드에 하드코딩되지 않았는지
  - 코드 전체에서 API 키, 비밀번호, 토큰을 찾지 못했습니다. `.gitignore`에 `.env`가 들어 있습니다.
- 사용자 입력값 검증 등 기본 보안 사항 확인
  - 사용자 입력은 방향(left/right)뿐이고, `submit()`에서 두 값 외에는 무시합니다.
  - `innerHTML`에 넣는 카드 이름은 `esc()`로 이스케이프하고, 나머지 마크업은 코드 안의 고정 문자열입니다.
  - localStorage에서 읽은 기록은 `toScore()`와 `isFinite()`로 숫자인지 확인하고, 파싱 오류는 `try/catch`로 막아 기본값으로 시작합니다.
- 외부 데이터/의존성 사용 시 출처와 위험 검토했는지
  - 외부 라이브러리, CDN, 네트워크 요청(`fetch` 등), `eval`이 없습니다. 이미지와 효과음은 모두 저장소 안의 파일이거나 Web Audio로 직접 만든 소리입니다.

[ ]  **3. 에러가 난 부분을 디버깅하여 "문제를 해결한 기록"을 남겼나요?**
- 에이전트가 만든 코드의 오류를 어떻게 발견하고 수정했는지
  - Git 기록이 커밋 1개(`2f8611c 마감 청소 게임`)뿐이고, README.md와 PRD.md에도 오류를 발견하고 고친 기록이 없습니다.
- 새로운 시도 및 추가 실험이 기록되어 있는지
  - 코드에 실패 연출(`BROOM_BROKEN`, `STAMP_FAIL`)과 숨겨진 "튜토리얼 다시 보기" 버튼이 남아 있어 규칙을 바꿔 본 흔적은 보이지만, 무엇을 왜 바꿨는지는 기록되어 있지 않습니다.



# 참고 링크 및 코드 개선

## 1.리뷰 시 참고한 링크가 있다면 링크와 간략한 설명을 첨부합니다.

- [MDN - Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API)
  - 탭이 숨겨졌는지 알려 주는 `visibilitychange` 이벤트 설명입니다. 개선 제안 1(백그라운드 탭 타이머)의 근거로 참고했습니다.
- [MDN - setInterval()](https://developer.mozilla.org/en-US/docs/Web/API/Window/setInterval)
  - 비활성 탭에서 브라우저가 타이머 호출 간격을 늘린다는 설명이 있습니다. 게임 타이머(`tick`)가 50ms 간격을 전제로 하는지 확인할 때 참고했습니다.
- [MDN - Element.innerHTML](https://developer.mozilla.org/en-US/docs/Web/API/Element/innerHTML)
  - `innerHTML`에 문자열을 넣을 때의 보안 주의사항입니다. 카드 이름이 `esc()`로 이스케이프되는지 보안 검토할 때 참고했습니다.
- [MDN - Window.localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)
  - 점수 기록 저장 방식과, 저장소를 쓸 수 없을 때 예외가 날 수 있다는 점을 확인했습니다. 코드는 `try/catch`로 잘 처리하고 있습니다.
- [MDN - Pointer events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events)
  - 마우스와 터치를 하나의 이벤트로 처리하는 방식입니다. PC 드래그와 휴대폰 스와이프가 같은 코드로 동작하는 이유를 이해할 때 참고했습니다.

## 2.리뷰를 통해 개선을 제안할 부분이 있다면 내용과 간략한 설명을 첨부합니다.

**1) 탭이 숨겨지면 게임 시간이 느리게 흐름** (`script.js` `tick()`)
- 타이머는 50ms마다 `tick()`을 부르고, 한 번에 최대 0.25초만 줄입니다.
- 탭이 숨겨지면 브라우저가 `setInterval`을 약 1초 간격으로 늦추기 때문에, 1초가 지나도 0.25초만 줄어 게임 시간이 약 4배 느려집니다. (코드 분석 결과이며, 브라우저마다 정도는 다를 수 있습니다.)
- 탭이 숨겨지면 게임을 일시정지하고, 돌아오면 이어서 진행하도록 제안합니다.

```js
document.addEventListener('visibilitychange', function () {
  if (S.phase !== 'PLAYING') return;
  if (document.hidden) {
    clearInterval(S.timerId);
    S.timerId = null;
  } else {
    S.lastTickAt = performance.now();
    S.timerId = setInterval(tick, 50);
  }
});
```

**2) 쓰지 않는 코드 정리** (`script.js`, `index.html`)
- 규칙이 "항상 FINISH로 끝남"으로 바뀌면서 실패 연출(`BROOM_BROKEN`, `STAMP_FAIL`)과 `finishFxMarkup(ok)`의 `ok` 분기가 쓰이지 않습니다.
- "튜토리얼 다시 보기" 버튼(`btn-tutorial`)도 항상 숨겨져 있습니다.
- 지우거나, 나중에 쓸 계획이라면 주석으로 이유를 남기면 코드를 읽는 사람이 덜 헷갈립니다.

**3) 파일 맨 위 주석이 실제 규칙과 다름** (`script.js` 3번째 줄)
- 주석은 "오답과 시간 초과 -1(0점 미만 없음)"으로 점수가 깎이는 것처럼 읽힙니다.
- 실제로는 남은 시간이 1초 줄어듭니다. "오답과 시간 초과는 남은 시간 −1초"로 고치기를 제안합니다.

**4) 튜토리얼에서 틀리면 보조 안내가 사라짐** (`submitTutorial()`)
- 처음에는 "(← → 키, 구역 클릭도 가능)"이 함께 나오지만, 틀린 뒤에는 `HINTS[card.kind]`만 다시 보여 줘서 이 안내가 빠집니다.
- 틀린 뒤에도 같은 문구를 보여 주면 처음 하는 사람이 조작 방법을 놓치지 않습니다.

**5) 배경 이미지 용량** (`assets/backgrounds/event-bar-closing-v1.png`)
- PNG 1.8MB라 휴대폰에서 처음 열 때 배경이 늦게 뜰 수 있습니다. WebP나 JPG로 바꾸면 용량을 크게 줄일 수 있습니다.

**6) "다시 하기" 버튼 이름과 동작**
- 결과 화면의 "다시 하기"를 누르면 바로 다시 시작하지 않고 시작 화면으로 가서, "처음으로"와 동작이 같습니다.
- PRD.md에 적힌 의도대로이긴 하지만, 바로 카운트다운으로 넘어가게 하거나 버튼을 하나로 합치면 덜 헷갈립니다.

# 총평

PRD.md에 적힌 플레이 흐름과 규칙이 실제 게임에서 그대로 동작합니다. 튜토리얼, 카운트다운, 30초 본게임, FINISH 연출, 결과, 점수 기록까지 막힘없이 이어졌고, 키보드·클릭·드래그와 휴대폰 스와이프가 모두 하나의 `submit()`으로 모여 있어 구조가 깔끔합니다. 오답을 연속으로 내도 시간이 0.0초에서 멈추고 점수가 0점 아래로 내려가지 않는 등 PRD의 완성 기준도 지켜졌습니다.

보안 면에서는 외부 라이브러리와 네트워크 요청이 없고, 카드 이름 이스케이프와 저장된 기록 검증까지 되어 있어 걱정할 부분이 거의 없습니다. 바의 분위기를 살린 일러스트와 Web Audio로 직접 만든 효과음, 카드 던지기 연출도 완성도를 높여 줍니다.

아쉬운 점은 개발 과정의 기록입니다. Git 커밋이 하나뿐이고 오류를 어떻게 찾고 고쳤는지 남아 있지 않아, ART 3번 항목을 확인할 수 없었습니다. 코드에 남은 실패 연출처럼 규칙을 바꾼 흔적도 이유가 적혀 있지 않습니다. 앞으로는 기능 단위로 커밋을 나누고, 에이전트가 만든 오류와 수정 과정을 README나 별도 문서에 짧게라도 남기면 좋겠습니다. 위의 백그라운드 탭 타이머 문제와 쓰지 않는 코드 정리까지 반영하면 더 단단한 게임이 될 것 같습니다.
