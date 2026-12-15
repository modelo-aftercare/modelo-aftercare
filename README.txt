MODELO 시술 후 주의사항 - Cloudflare Pages + D1 버전

구조
- public/index.html : 고객이 보는 페이지 (첨부해주신 디자인 유지)
- public/admin/index.html : 관리자 로그인/편집 페이지
- functions/ : 로그인, 저장, 이미지 업로드를 처리하는 서버 기능
- schema.sql : Cloudflare D1에 처음 한 번 붙여넣을 데이터베이스 명령

중요
- 고객 주소: https://프로젝트명.pages.dev/
- 관리자 주소: https://프로젝트명.pages.dev/admin/
- 관리자 수정 후 저장하면 D1에 저장되어 고객 페이지에 즉시 반영됩니다.
- 고객 페이지에는 관리자 버튼이 없습니다.
- 이미지 파일은 PNG/JPG/WEBP, 1.4MB 이하로 제한합니다.
- 비밀번호는 PBKDF2-SHA256으로 해시하여 D1에 저장합니다. 원문 비밀번호는 저장하지 않습니다.
- 로그인 5회 실패 시 15분 잠금, HttpOnly/Secure/SameSite 세션 쿠키, CSRF 확인을 사용합니다.

배포는 README_초간단_설치가이드.txt를 따라 하세요.
