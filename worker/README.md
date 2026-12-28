# MyNear콕 — 전 세계 AI 수채화 지도 자동 생성 서버 (정식 출시용)

사용자가 어떤 도시·경로를 넣어도 **시모노세키 스타일 수채화 일러스트 지도**를 자동 생성해 주는 Cloudflare Worker 백엔드입니다.
**텍스트·번호·말풍선은 AI가 그리지 않고**(오타 0%) 앱의 Canvas가 정확한 좌표 위에 깨끗하게 얹습니다.

## 1. 구조
```
[MyNear콕 웹/앱] ──POST /api/generate-map──▶ [Cloudflare Worker]
                                                 ├─ 1) KV 캐시 확인 (중복 요청 0원)
                                                 ├─ 2) Gemini Imagen 3 또는 OpenAI gpt-image-1 호출
                                                 └─ 3) 배경 일러스트 반환 → 앱이 핀·말풍선·화살표 합성!
```

## 2. 배포 방법 (3단계)
```bash
npm i -g wrangler
wrangler login
wrangler kv namespace create MAP_CACHE
wrangler secret put GEMINI_API_KEY   # 또는 OPENAI_API_KEY
wrangler deploy
```
배포 후 발급된 Worker 주소를 `index.html`의 `AI_MAP_ENDPOINT`에 넣으면 즉시 연동됩니다.

## 3. 예상 단가 (참고 추정치)
- **Cloudflare Worker 서버**: 무료 티어 하루 10만 요청 (0원)
- **AI 이미지 1장 생성 원가**: 약 40~100원 (모델·해상도에 따라 변동, 정식 계약 시 최신 단가 재확인)
- **캐시 적중 시**: 0원 (같은 도시 인기 경로 재사용)
- **권장 판매가 예시**: 첫 1장 무료 체험 → 추가 장당 990원 또는 월 2,900원 무제한 패스
