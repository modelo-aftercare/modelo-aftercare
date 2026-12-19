MODELO Aftercare - Cloudflare Workers Static Assets 버전

현재 Cloudflare UI(Workers & Pages > From Git repository)에 맞춘 버전입니다.
기존 GitHub 저장소에 다음 2개만 추가해도 됩니다.
1) wrangler.jsonc (저장소 최상단)
2) src/index.js

기존 public 폴더와 schema.sql은 그대로 사용합니다.
기존 functions 폴더는 남아 있어도 배포에 사용되지 않습니다.

Cloudflare 배포 화면:
Build command: 비워도 됨 (또는 npm install 불필요)
Deploy command: npx wrangler deploy
Preview command: 기본값 유지

배포 후 D1 DB를 만들고 DB binding 이름을 DB로 연결하고,
SETUP_SECRET Secret을 추가한 뒤 재배포합니다.
