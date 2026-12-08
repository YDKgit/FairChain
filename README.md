# FairChain

티켓 위변조 방지 · 공정 대기열 플랫폼 (캡스톤디자인)

예매 사이트(고객사)가 FairChain API를 부르면, FairChain이 대기 순번을 매기고 티켓의 발행 · 판매 · 취소 · 입장 기록을
블록체인 노드에 남긴다. 노드는 Raft로 같은 장부를 유지하고, 티켓을 확인할 때 FairChain이 노드의 답을 비교해 위변조를 가려낸다.

```
사용자 화면 (웹 · 모바일 앱)
        │
예제서버 :8080  ──X-API-KEY──▶  FairChain :8081  ──X-Node-Secret──▶  노드 :9001 · 9002 · 9003 …
(콘서트 예매 사이트)             (대기열 · 기록 · 검증, Redis)          (리더 층 Raft + 팀원 사본)
```

## 모듈

| 모듈 | 종류 | 설명 |
|---|---|---|
| `fairchain-api` | 라이브러리 | FairChain이 제공하는 약속 (인터페이스 · DTO · HttpRequester · RecordHasher) |
| `node-api` | 라이브러리 | 노드가 제공하는 약속 |
| `example-server` | Spring Boot | 예제서버 (콘서트 예매 사이트). 화면은 `example-server/frontend`(React), 앱은 `example-server/mobile`(Expo) |
| `fairchain` | Spring Boot | FairChain 서버 (대기열 · 블록 기록 · 검증 · 점검 화면 · 관제 대시보드) |
| `node` | Spring Boot | 블록체인 노드 (같은 코드로 여러 대 실행, MicroRaft) |

그 밖에 `scripts/`(실행 · 시연 · 측정 도구), `loadtest/`(JMeter 부하 테스트), `docs/`(설계 · 실행 문서).

## 빌드 · 테스트

JDK 17이 필요하다. 테스트까지 함께 돈다.

```bash
./gradlew build
```

## 실행

JDK 17 · Python 3이 필요하다. 예제서버 · FairChain · 노드 3대 · Redis를 한 번에 띄운다
(Redis가 없으면 Windows는 시연용 대체 서버를 띄우고, macOS는 `brew install redis`가 필요하다).

Windows (PowerShell):

```powershell
.\scripts\run-local.ps1      # 빌드 후 전부 실행
.\scripts\stop-local.ps1     # 전부 종료
```

macOS · Linux:

```bash
./scripts/run-local.sh       # 빌드 후 전부 실행
./scripts/stop-local.sh      # 전부 종료
```

| 주소 | 내용 |
|---|---|
| http://localhost:8080 | 예제 예매 사이트 (FairTicket) — 로그인 화면의 시연 계정으로 바로 들어갈 수 있다 |
| http://localhost:8080/admin | 예제서버 운영자 화면 (공연 · 좌석 등록, 취소표 재배정) |
| http://localhost:8080/gate | 입장 게이트 (QR 스캔) |
| http://localhost:8081/inspector.html | FairChain 점검 화면 (받은 요청 · DB · 노드별 블록, 노드 추가 · 제거) |
| http://localhost:8081/dashboard.html | 관제 대시보드 |

운영자 · 스태프 계정과 비밀번호는 실행이 끝나면 화면에 출력된다. 옵션과 시연 순서는 [docs/LOCAL-RUN.md](docs/LOCAL-RUN.md).

## 문서

| 문서 | 내용 |
|---|---|
| [docs/LOCAL-RUN.md](docs/LOCAL-RUN.md) | 로컬 전체 실행 · 옵션 · 시연 순서 |
| [docs/PC3대_실행_세팅.md](docs/PC3대_실행_세팅.md) | PC 3대에 나눠 띄우기, 초기 데이터, 측정 결과 |
| [docs/FairChain_노드구조_결정.md](docs/FairChain_노드구조_결정.md) | 노드 구조 (Raft 기반 2층 구조) 결정 |
| [docs/Raft_구현_정리.md](docs/Raft_구현_정리.md) | 노드 Raft 구현 정리 |
| [docs/시연_시나리오.md](docs/시연_시나리오.md) | 노드 시연 시나리오 (리더 교체 · 팀원 · 판정) |
| [docs/측정_기준.md](docs/측정_기준.md) | 노드 속도 측정 기준 |
| [loadtest/README.md](loadtest/README.md) | JMeter 부하 테스트 시나리오 · 실행 · 결과 |
| [example-server/mobile/README.md](example-server/mobile/README.md) | 모바일 앱 (Expo Go) 실행 |

사용한 오픈소스는 [NOTICE](NOTICE)에 적었다.
