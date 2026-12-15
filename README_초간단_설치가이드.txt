[정말 처음 하는 분용] MODELO 웹페이지 설치 가이드

준비물은 무료 계정 2개입니다.
1) GitHub 계정
2) Cloudflare 계정

왜 GitHub가 필요한가요?
이 페이지는 단순 HTML뿐 아니라 로그인/저장 기능(functions)이 있어서 Cloudflare의 '파일 끌어놓기' 방식으로는 functions 폴더가 작동하지 않습니다. Cloudflare 공식 문서도 Functions가 있는 Pages 프로젝트는 Git 연결 방식 또는 Wrangler 배포를 사용하도록 안내합니다.

A. GitHub에 파일 올리기
1. 이 ZIP을 컴퓨터에서 압축 해제합니다.
2. github.com에 로그인합니다.
3. 오른쪽 위 + 버튼 > New repository를 누릅니다.
4. Repository name에 modelo-aftercare라고 입력합니다.
5. Private를 선택해도 됩니다.
6. Create repository를 누릅니다.
7. 화면의 'uploading an existing file'을 누릅니다.
8. 압축을 푼 폴더 안의 public, functions 폴더와 schema.sql 등을 모두 끌어놓습니다. 폴더 구조가 그대로 올라가야 합니다.
9. 아래쪽 Commit changes를 누릅니다.

B. Cloudflare에서 Pages 만들기
1. dash.cloudflare.com에 로그인합니다.
2. Workers & Pages로 들어갑니다.
3. Create application > Pages(또는 Continue to Pages) > Import an existing Git repository를 선택합니다.
4. GitHub 연결을 허용하고 modelo-aftercare 저장소를 선택합니다.
5. 설정값:
   - Project name: modelo-aftercare (원하는 이름 가능)
   - Production branch: main
   - Framework preset: None
   - Build command: exit 0
   - Build output directory: public
6. Save and Deploy를 누릅니다.
7. 잠시 후 https://modelo-aftercare.pages.dev 같은 주소가 생깁니다.
   아직 DB 연결 전이라 시술 기본 화면은 보이지만 관리자 저장은 작동하지 않을 수 있습니다. 정상입니다.

C. 무료 D1 데이터베이스 만들기
1. Cloudflare 왼쪽 메뉴에서 Storage & databases > D1로 이동합니다.
2. Create database를 누릅니다.
3. 이름을 modelo-aftercare-db로 입력하고 생성합니다.
4. 생성한 DB를 열고 Console 탭으로 갑니다.
5. 이 패키지의 schema.sql 파일을 메모장으로 엽니다.
6. 안의 내용을 전부 복사해서 D1 Console에 붙여넣고 Execute를 누릅니다.
7. 오류 없이 완료되면 데이터베이스 준비 끝입니다.

D. Pages와 D1 연결하기
1. Workers & Pages > modelo-aftercare 프로젝트를 엽니다.
2. Settings > Bindings로 갑니다.
3. Add binding > D1 database를 선택합니다.
4. Variable name은 반드시 DB 라고 입력합니다. (대문자 DB)
5. Database에서 modelo-aftercare-db를 선택하고 저장합니다.

E. '최초 관리자 만들기용 암호' 설정하기
1. 같은 Pages 프로젝트에서 Settings > Variables and Secrets(또는 Environment variables)를 찾습니다.
2. Add variable/secret을 누릅니다.
3. 이름은 반드시 SETUP_SECRET
4. 값은 본인만 아는 긴 암호를 넣습니다. 예: Modelo-First-Setup-2026-아무문자
5. 가능하면 Secret/Encrypt 옵션으로 저장합니다.
6. 이 값은 '처음 관리자 계정을 만드는 순간'에만 사용합니다.

F. 꼭 한 번 다시 배포하기
D1 Binding과 SETUP_SECRET를 추가한 뒤 Deployments에서 Retry deployment 또는 새 배포를 실행합니다.
Cloudflare 공식 문서상 D1 Binding을 추가한 뒤에는 재배포해야 적용됩니다.

G. 관리자 계정 만들기
1. 주소창에 https://내주소.pages.dev/admin/ 을 입력합니다.
2. 처음이면 '처음 한 번만 설정' 화면이 뜹니다.
3. 설치 암호: E단계에서 만든 SETUP_SECRET 값을 넣습니다.
4. 관리자 이메일: 실제로 사용할 이메일을 입력합니다.
5. 관리자 비밀번호: 12자 이상으로 만듭니다.
6. 관리자 만들기를 누릅니다.
7. 그 다음 로그인합니다.

H. 관리자에서 수정하기
- 공식 홈페이지 주소 수정
- 로고/심볼 이미지 교체
- 시술 추가/삭제
- 시술 순서 변경
- 주의사항 수정
- 시술 이미지 업로드
- 마지막에 '저장하기'를 누릅니다.
저장 후 고객 페이지를 새로고침하면 바로 변경 내용이 보입니다.

I. 카카오 비즈니스채널에 넣을 주소
고객에게 연결할 주소는 관리자 주소가 아니라:
https://내주소.pages.dev/
입니다.
/admin/ 주소는 직원끼리만 보관하세요.

J. 비용에 대해
현재 Cloudflare D1 Free 플랜은 무료 사용량을 제공합니다. 이 사이트는 데이터가 작고 조회/수정 횟수가 적은 구조라 일반적인 병원 안내 페이지 사용량은 무료 범위보다 매우 작은 편으로 설계했습니다.
다만 어느 외부 서비스도 '정책이 영원히 절대 바뀌지 않는다'고 보장할 수는 없습니다. Cloudflare의 향후 무료 정책 변경 가능성은 있습니다.

문제가 생기면 확인할 것 3개
1. Pages Settings > Bindings의 이름이 정확히 DB인가?
2. SETUP_SECRET가 정확히 설정됐는가?
3. Binding/Secret 설정 후 재배포했는가?
