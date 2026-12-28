# MyNear콕 — 내 여행 지도 (독립 웹 버전)

구매자·방문자 각자의 폰 브라우저(`localStorage`)에 경로가 따로 저장되는 독립 웹 버전입니다.
라이브: https://mynearkok.github.io/istanbul/

## 지금 되는 것
- 여행 시작 선택(목적지·이동수단·일정·취향) → 내 여행 지도 만들기
- 손그림 지도 도시: 이스탄불·서울·제주·오사카·신주쿠·대부도, 시모노세키 수채화 지도(`assets/`)
- 그 외 도시는 실제 지도(Leaflet)로 자동 지원, 장소 이름만 입력하면 위치 자동 검색해 핀 찍기
- 장소 직접 입력·지도에서 찍어 추가, 경로 담기·일차 나누기, 구글맵 다중 경유지 길찾기
- 내 경로 링크 복사(`#city=...&r=...`)로 공유
- 완성 지도 만들기: Cloudflare Worker(`worker/`)가 AI 수채화 배경을 만들고 앱이 핀·라벨을 얹음

## 포함된 파일
- `index.html` — 앱 본체 (지도, 핀, 경로, 공유, 완성 지도)
- `map.png`, `map-seoul.png`, `map-jeju.png`, `map-osaka.png`, `map-shinjuku.png`, `map-daebudo.png` — 손그림 배경 지도
- `assets/shimonoseki-watercolor-map.jpg` — 시모노세키 수채화 지도
- `pin-*.png` — 카테고리 핀 그림
- `worker/` — AI 지도 생성 서버 (Cloudflare Worker, 배포 방법은 `worker/README.md`)

## 무료로 공개 링크 만드는 법 (택 1)
1. **GitHub Pages (추천 · 무료)**
   - GitHub 저장소에 파일 업로드 → Settings → Pages → Branch: `main` 저장
2. **Netlify Drop / Cloudflare Pages (드래그 앤 드롭 · 무료)**
   - 이 폴더 그대로 올려 주면 몇 초 만에 `https://...` 링크 생성

## 판매 전 체크
- `money-card` 안의 마이리얼트립·클룩 제휴 링크 자리를 실제 링크로 교체하세요.
