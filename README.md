# 특강 신청 웹앱

학생은 학번과 이름으로 특강을 신청합니다. 운영 담당자는 카카오로 로그인하고 승인된 계정으로 신청 명단을 확인합니다.

**처음 설치할 때는 [설정 및 운영 안내서](SETUP.md)를 1절부터 순서대로 진행하세요.**

| 명령 | 용도 |
| --- | --- |
| `npm ci` | 잠금 파일 기준으로 의존성 설치 |
| `npm run dev` | 로컬 개발 서버 시작 |
| `npm run typecheck` | Next.js 경로 타입 생성 및 TypeScript 검사 |
| `npm test` | 로컬 PostgreSQL 엔진으로 접수와 권한 테스트 |
| `npm run build` | 운영 빌드 |
| `npm start` | 운영 빌드 로컬 실행 |

Node.js 24.x를 사용합니다. [프로젝트 요구사항](prd.md)과 [SQL 마이그레이션](supabase/migrations/202612070001_lecture_registration.sql)을 참고하세요.
