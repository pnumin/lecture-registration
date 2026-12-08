# 특강 신청 웹앱 설정 및 운영 안내

## 1. 준비물과 설정 순서

- Node.js 24.x를 설치한 PC와 이 프로젝트 폴더
- Supabase 프로젝트 관리자 권한
- Kakao Developers 앱 생성 또는 편집 권한
- Vercel 배포 권한과 배포에 연결할 Git 저장소
- 특강명, 장소, 한국 시간 기준 특강 및 접수 일정, 정원 정책, 학교 학번 형식, 공개할 문의처, 담당자 권한 부여 대상
- 신청 정보의 보관 기간, 삭제 담당자와 삭제 시점

**Supabase 생성 → SQL 적용 → 테스트 특강 등록 → 카카오 설정 → 로컬 실행 → Vercel 배포 → 담당자 승인 → 운영 검증** 순서로 진행합니다. 로컬과 미리보기에는 테스트용 Supabase 프로젝트와 가상 학생 정보를 사용합니다. 운영용 Supabase 프로젝트에도 같은 마이그레이션을 적용합니다.

| 주소 예시 | 역할 |
| --- | --- |
| `http://localhost:3000/` | 로컬 학생 신청 화면 |
| `http://localhost:3000/admin/login` | 로컬 담당자 로그인 |
| `https://lecture-example.vercel.app/` | 배포 후 학생에게 공유할 주소 |
| `https://lecture-example.vercel.app/admin` | 배포 후 담당자 명단 주소 |

문서의 프로젝트 주소, UUID, 일시, 계정은 예시입니다. 각 단계에서 실제 값으로 바꿉니다.

## 2. Supabase 프로젝트와 데이터베이스

### 2.1 프로젝트 만들기

1. [Supabase Dashboard](https://supabase.com/dashboard)에서 조직을 선택하고 **New project**를 누릅니다.
2. 예를 들어 테스트용은 `lecture-registration-test`, 운영용은 `lecture-registration-prod`로 지정합니다.
3. DB 비밀번호를 안전한 곳에 보관하고 리전을 선택한 뒤 프로젝트 생성이 끝날 때까지 기다립니다. 앱 환경 변수에는 DB 비밀번호를 입력하지 않습니다.
4. 프로젝트의 **Connect** 또는 **Settings → API Keys**에서 프로젝트 URL, **Publishable key**, **Secret key**를 확인합니다. Secret key가 아직 없다면 API Keys 화면에서 생성합니다.
5. 공개 키에는 `sb_publishable_`, 서버 키에는 `sb_secret_`으로 시작하는 값을 사용합니다. 비밀 키는 로컬의 `.env.local`과 Vercel의 서버 환경 변수에서만 관리합니다. [Supabase API 키](https://supabase.com/docs/guides/api/api-keys)

### 2.2 마이그레이션 적용

1. 왼쪽 메뉴에서 **SQL Editor → New query**를 엽니다.
2. [202612070001_lecture_registration.sql](supabase/migrations/202612070001_lecture_registration.sql) 파일 전체를 붙여 넣고 **Run**을 누릅니다.
3. **Table Editor**에서 `lectures`, `registrations`, `admin_users` 세 테이블이 보이는지 확인합니다.
4. 초기 마이그레이션은 프로젝트마다 한 번 적용합니다. 이미 반영한 프로젝트에 다시 실행하면 테이블 또는 함수가 이미 있다는 오류가 날 수 있습니다. 중간에 오류가 났다면 첫 번째 오류를 확인합니다. SQL 전체는 하나의 트랜잭션으로 묶여 있습니다.
5. 테이블의 RLS와 권한은 SQL이 설정합니다. 학생의 요청은 웹앱 API를 거쳐 서버에서 처리합니다.

### 2.3 테스트 특강 등록

SQL Editor에서 아래 쿼리를 실행하면 지금 신청할 수 있는 테스트 특강을 생성합니다. 결과 표의 `id`를 복사해 로컬의 `ACTIVE_LECTURE_ID`로 사용합니다.

```sql
insert into public.lectures
  (title, starts_at, venue, registration_opens_at, registration_closes_at, capacity, contact)
values
  ('바이브코딩 특강 테스트', now() + interval '2 days', '테스트 실습실',
   now() - interval '1 hour', now() + interval '1 day', 3, '테스트 운영 담당자')
returning id, title, registration_closes_at;
```

운영 프로젝트에는 실제 일정으로 바꾼 다음 아래 형식으로 등록합니다.

```sql
insert into public.lectures
  (title, starts_at, venue, registration_opens_at, registration_closes_at, capacity, contact)
values
  ('바이브코딩 특강', '2026-12-18 14:00:00+09:00', '본관 2층 컴퓨터실',
   '2026-12-07 09:00:00+09:00', '2026-12-17 17:00:00+09:00', 30,
   '학교 특강 운영 담당자 000-0000-0000')
returning id, title;
```

- 신청 시작 시각은 마감 시각보다 앞서야 합니다. 마감 시각부터 신규 접수를 받지 않습니다.
- 한국 시간으로 입력할 때는 `+09:00`을 붙입니다. 대시보드 표시가 UTC여도 앱 화면은 한국 시간으로 표시합니다.
- 정원 제한을 두지 않으려면 `30` 대신 `null`을 입력합니다. 제한을 둘 때는 양의 정수를 입력합니다.
- 문의처는 학생 화면에 그대로 표시되므로 공개할 수 있는 연락처를 입력합니다.

## 3. Kakao Developers와 Supabase Auth

### 3.1 카카오 앱 설정

1. [Kakao Developers](https://developers.kakao.com/)에 로그인하고 **내 애플리케이션**에서 앱을 추가하거나 기존 앱을 선택합니다. 가능하면 테스트용과 운영용 앱을 구분합니다.
2. 앱 설정에서 **앱 → 플랫폼 키**를 열고 사용할 **REST API 키**를 선택합니다. 이 값이 Supabase의 Kakao Client ID입니다.
3. Supabase **Authentication → Sign In / Providers → Kakao** 화면에서 **Callback URL**을 복사합니다. 기본 형태는 `https://<프로젝트-ref>.supabase.co/auth/v1/callback`입니다.
4. Kakao Developers의 REST API 키 편집 화면에서 **카카오 로그인 Redirect URI**에 방금 복사한 Supabase 주소를 등록합니다.
5. **앱 → 플랫폼 키 → REST API 키**에서 2단계에서 선택한 키를 열고 **클라이언트 시크릿**으로 이동합니다. **코드**가 없으면 **코드 생성**을 누릅니다. **활성화**가 **ON**인지 확인한 뒤 **코드**를 복사합니다. [카카오 공식 안내](https://developers.kakao.com/docs/ko/app-setting/app#client-secret)
6. **제품 설정 → 카카오 로그인 → 일반**에서 카카오 로그인을 활성화합니다. 이어서 **제품 설정 → 카카오 로그인 → 동의항목**을 열고, **개인정보** 표에서 **닉네임**과 **프로필 사진** 오른쪽의 **설정** 버튼을 각각 누릅니다.

   | 항목 | 동의 단계 | 동의 목적에 입력할 문구 |
   | --- | --- | --- |
   | 닉네임 (`profile_nickname`) | 선택 동의 | 카카오 로그인 연동 시 닉네임을 제공받습니다. |
   | 프로필 사진 (`profile_image`) | 선택 동의 | 카카오 로그인 연동 시 프로필 사진 URL을 제공받습니다. |

   저장 후 두 항목의 상태가 **사용 안 함**에서 **선택 동의**로 바뀌었는지 확인합니다. 두 항목은 화면 상단의 **추가 기능 신청** 없이 설정할 수 있습니다. [카카오 동의항목 안내](https://developers.kakao.com/docs/ko/kakaologin/utilize)

   **카카오계정(이메일)**은 **사용 안 함**으로 둡니다. 담당자 권한은 Supabase 사용자 UUID로 확인합니다. Supabase의 **Allow users without an email**은 바로 아래 3.2절의 3단계에서 켭니다.
7. Kakao Developers의 앱 상태에 따라 테스트 계정이 제한되는 경우 사용할 담당자 계정이 로그인할 수 있는지도 확인합니다. [Supabase 카카오 로그인 설정](https://supabase.com/docs/guides/auth/social-sign-in/auth-kakao)

### 3.2 Supabase 공급자 설정

1. **Authentication → Sign In / Providers → Kakao**를 엽니다.
2. **Kakao Enabled**를 켭니다. **Kakao Client ID**에는 3.1절에서 선택한 **REST API 키**를, **Kakao Client Secret**에는 같은 키의 **클라이언트 시크릿 → 코드**(3.1절 5단계)를 붙여 넣습니다.
3. **Allow users without an email**을 켜고 저장합니다. 사용하지 않는 이메일 인증과 다른 로그인 공급자는 비활성화합니다.
4. Supabase Auth의 **Allow new users to sign up**을 켜 둡니다. 첫 카카오 로그인 시 Auth 사용자 ID가 생성됩니다. 명단 조회에는 운영자의 별도 승인이 필요합니다.
5. **Authentication → URL Configuration**에서 테스트 프로젝트의 **Site URL**을 `http://localhost:3000`으로 지정하고, **Redirect URLs**에 `http://localhost:3000/auth/callback`을 추가합니다. 운영 프로젝트의 Site URL과 Redirect URLs는 5절을 따릅니다.

| 값을 등록할 곳 | 등록할 주소 |
| --- | --- |
| Kakao Developers의 카카오 로그인 Redirect URI | Supabase 주소 `https://<프로젝트-ref>.supabase.co/auth/v1/callback` |
| Supabase Auth의 Redirect URLs | 웹앱 콜백 주소 `http://localhost:3000/auth/callback` 또는 `https://lecture-example.vercel.app/auth/callback` |
| 환경 변수 `APP_URL` 및 운영 Site URL | 웹앱 기본 주소 `https://lecture-example.vercel.app` |

카카오 인증이 끝나면 Supabase가 응답을 받은 뒤 웹앱의 `/auth/callback`으로 돌려보냅니다. 로컬에서 포트나 호스트를 바꾸면 `APP_URL`, 접속 주소, Supabase의 앱 콜백 주소를 함께 맞춥니다. [Supabase 리디렉션 설정](https://supabase.com/docs/guides/auth/redirect-urls)

## 4. 로컬 실행

### 4.1 패키지 설치

PowerShell을 열고 프로젝트 폴더에서 실행합니다.

```powershell
node -v
npm -v
npm ci
Copy-Item .env.example .env.local
```

`node -v`가 `v24.`로 시작하는지 확인합니다. 설치 후에도 이전 버전이 나오면 새 PowerShell 창을 열어 다시 확인합니다. `.env.local` 파일을 이미 작성했다면 복사 명령을 건너뜁니다.

### 4.2 환경 변수 입력

`.env.local`을 편집합니다. 아래 여섯 값 중 처음 다섯 개는 필수입니다.

| 변수 | 입력할 값 |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | 테스트용 Supabase 프로젝트 URL. 예시 `https://abcdef123456.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 같은 프로젝트의 `sb_publishable_` 키 |
| `SUPABASE_SECRET_KEY` | 같은 프로젝트의 `sb_secret_` 키 |
| `ACTIVE_LECTURE_ID` | 테스트용 `lectures` 행을 추가하며 받은 UUID |
| `APP_URL` | 로컬 실행용 주소 `http://localhost:3000`. 경로와 쿼리 문자열 없이 입력합니다. Vercel 운영 주소는 5절의 절차에 따라 Vercel 환경 변수로 등록합니다. |
| `STUDENT_NUMBER_PATTERN` | 선택 항목. 예를 들어 숫자 5자리는 `[0-9]{5}` |

학번 규칙을 비워 두면 앞뒤 공백을 제외하고 1~32자의 문자, 숫자, 하이픈을 허용합니다. 학교에 고정 규칙이 있다면 운영 전에 지정합니다.

| 학교 학번 예시 | `STUDENT_NUMBER_PATTERN` 값 |
| --- | --- |
| 숫자 5자리 `00123` | `[0-9]{5}` |
| 숫자 6자리 `001234` | `[0-9]{6}` |
| 영문 대문자 한 글자와 숫자 5자리 `A00123` | `[A-Z][0-9]{5}` |
| 하이픈으로 구분된 `1-02-03` | `[1-3]-[0-9]{2}-[0-9]{2}` |

패턴은 전체 학번에 적용됩니다. 슬래시로 감싸거나 플래그를 붙이지 않습니다. 학번은 문자열로 처리되어 `00123`의 앞자리 0이 저장됩니다.

### 4.3 실행과 자체 검사

```powershell
npm run dev
```

터미널에서 `http://localhost:3000`이 표시되면 브라우저에서 엽니다. 테스트 특강 정보와 신청 양식이 표시되는지 확인하고 가상 학번과 이름으로 제출합니다. 같은 설정으로 로그인까지 확인하려면 주소 끝에 `/admin/login`을 붙입니다. 환경 변수를 수정한 후에는 서버를 종료하고 다시 실행합니다.

다른 PowerShell 창에서 아래 명령을 실행할 수 있습니다.

```powershell
npm run typecheck
npm test
npm run build
```

## 5. Vercel 운영 배포

1. 먼저 운영용 Supabase 프로젝트에서 2절의 마이그레이션과 실제 특강 등록, 3절의 Kakao 공급자 설정을 완료합니다. 운영 특강 UUID를 기록합니다.
2. 앱 파일을 배포에 사용할 Git 저장소에 올립니다. `package-lock.json`과 마이그레이션을 포함합니다. `.env.local`과 비밀 키는 저장소에 올리지 않습니다.
3. [Vercel Dashboard](https://vercel.com/dashboard)에서 **Add New → Project**를 선택하고 해당 저장소를 가져옵니다. Root Directory는 이 프로젝트의 `package.json`이 있는 폴더, Framework Preset은 **Next.js**로 지정합니다.
4. Node.js 버전은 프로젝트의 `package.json`에 지정한 24.x를 사용합니다. 프로젝트 설정의 **Node.js Version**도 확인합니다. [Vercel Node.js 버전](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)
5. Vercel의 **Settings → Environment Variables**에서 운영 Supabase URL과 두 API 키, `ACTIVE_LECTURE_ID`를 **Production**에 등록합니다. `SUPABASE_SECRET_KEY`는 민감한 값으로 관리합니다. 운영 주소가 아직 정해지지 않았다면 `APP_URL`을 비워 두고 첫 배포를 진행합니다. 담당자 로그인은 운영 주소를 등록한 뒤 사용할 수 있습니다. [Vercel 환경 변수](https://vercel.com/docs/environment-variables)

### 배포 후 수정

1. Vercel의 **Settings → Domains**에서 운영 주소를 확인합니다. 아래 예시의 `https://lecture-example.vercel.app`은 실제 운영 주소로 바꿉니다.

   | 설정 위치 | 항목 | 입력할 주소 |
   | --- | --- | --- |
   | Vercel **Settings → Environment Variables → Production** | `APP_URL` | `https://lecture-example.vercel.app` |
   | 운영 Supabase **Authentication → URL Configuration** | **Site URL** | `https://lecture-example.vercel.app` |
   | 운영 Supabase **Authentication → URL Configuration** | **Redirect URLs** | `https://lecture-example.vercel.app/auth/callback` 추가 |

2. 같은 Supabase 프로젝트를 계속 사용한다면 Kakao Developers의 **앱 → 플랫폼 키 → REST API 키 → 카카오 로그인 Redirect URI**에는 기존 Supabase 콜백 주소 `https://<프로젝트-ref>.supabase.co/auth/v1/callback`을 유지합니다. 운영용 Supabase 프로젝트를 별도로 만들었다면 해당 프로젝트의 **Kakao 공급자 설정**에 표시된 **Callback URL**을 등록합니다.
3. Vercel에서 `APP_URL`을 추가하거나 수정했으면 **Deployments → Redeploy**를 실행합니다. 재배포가 끝나면 운영 주소의 `/admin/login`에서 카카오 로그인을 확인합니다.
4. 미리보기에서 검증하려면 **Preview**에는 테스트용 Supabase 값만 지정합니다. 카카오 로그인까지 확인하려면 고정 미리보기 주소를 사용하고, 미리보기 주소와 일치하는 `APP_URL` 및 테스트 프로젝트의 리디렉션 URL을 설정합니다.
5. 카카오 로그인으로 담당자 승인을 완료하고 아래 7절 체크를 통과하면 학생용 주소를 공유합니다. 학생에게는 주소 끝이 `/`인 신청 화면을 제공합니다.

## 6. 담당자 승인과 권한 회수

### 6.1 첫 담당자 또는 추가 담당자 승인

1. 담당자가 **실제 운영 주소의 `/admin/login`**에서 **카카오로 로그인**을 누릅니다.
2. 첫 로그인 후 아직 권한이 없다면 화면에 접근 권한 안내와 로그인한 계정의 사용자 ID가 표시됩니다. 담당자가 해당 UUID를 운영 프로젝트 관리자에게 전달합니다.
3. 관리자는 담당자의 신원을 확인한 뒤 운영 Supabase **Authentication → Users**에서 해당 UUID가 존재하고 카카오 인증 계정인지 확인합니다. 계정 닉네임만 보고 승인하지 않습니다.
4. 관리자가 운영 Supabase **SQL Editor**에서 아래 쿼리를 실행합니다. 예시 UUID를 담당자의 실제 UUID로 바꿉니다.

```sql
insert into public.admin_users (user_id)
values ('00000000-0000-4000-8000-000000000000')
on conflict (user_id) do nothing;
```

5. 담당자가 **승인 후 명단 열기**를 누르거나 `/admin`을 다시 엽니다. 세션이 끝난 경우 카카오로 다시 로그인합니다.
6. 명단에 접수 인원, 학번, 이름, 접수 시각이 표시되는지 확인합니다. 접수 건이 늘면 페이지를 이동해 조회할 수 있습니다.

### 6.2 승인된 ID 확인과 권한 회수

```sql
select user_id from public.admin_users;
```

담당자가 변경되면 아래 쿼리의 UUID를 해당 담당자 ID로 바꿔 권한을 제거합니다.

```sql
delete from public.admin_users
where user_id = '00000000-0000-4000-8000-000000000000'
returning user_id;
```

운영 서버는 명단 요청마다 권한을 확인합니다. 다른 카카오 계정으로 확인할 때는 별도의 시크릿 창이나 브라우저 프로필을 사용합니다. 앱에서 로그아웃한 뒤에도 브라우저에 카카오 자체 로그인 상태가 남아 있을 수 있습니다.

## 7. 학생에게 링크를 보내기 전 확인

테스트 프로젝트에서 가상 학생 정보로 아래 순서대로 진행합니다. 운영 배포 후에는 별도의 브라우저 세션에서 주소, 표시 정보, 담당자 인증을 한 번 더 확인합니다. 운영 특강에 가상 신청을 넣었다면 학생에게 링크를 보내기 전에 해당 테스트 건을 삭제합니다.

| 확인 항목 | 확인 절차와 기대 결과 |
| --- | --- |
| 학생 모바일 화면 | 휴대전화에서 주소를 열면 특강 정보, 신청 기간, 입력 필드가 한 화면 폭에 맞게 표시됩니다. |
| 저장과 앞자리 0 | `00123`과 `테스트 학생`을 제출하면 완료 안내가 뜹니다. 담당자 화면에 `00123` 그대로 표시됩니다. |
| 공백과 형식 오류 | 공백만 입력하거나 학교 규칙에 맞지 않는 학번을 제출하면 해당 입력 아래에 수정 안내가 표시됩니다. |
| 중복 신청 | 접수 중에 같은 학번과 이름을 다시 제출하면 이미 접수되었다고 표시됩니다. 명단은 한 건입니다. 같은 학번과 다른 이름으로 제출하면 문의 안내가 표시됩니다. |
| 정원 마감 | 테스트 특강의 정원을 1명으로 지정하고 서로 다른 학번으로 거의 동시에 신청합니다. 명단은 한 건만 늘고 나머지 요청에는 정원 마감 안내가 표시됩니다. 새로고침하면 화면에 정원 마감이 표시됩니다. |
| 접수 기간 | 테스트 특강의 접수 시작 시각을 미래로 바꾼 후 열면 접수 예정이 표시됩니다. 마감 시각이 지난 특강을 열면 신규 신청 양식이 표시되지 않습니다. |
| 저장 결과를 확인할 수 없는 경우 | 브라우저의 네트워크를 끈 상태에서 제출하면 다시 시도할 수 있다는 안내가 표시됩니다. 네트워크를 켠 뒤 같은 값으로 다시 시도할 수 있습니다. |
| 담당자 접근 | 승인된 카카오 계정으로 로그인하면 명단을 볼 수 있습니다. 로그인하지 않은 시크릿 창에서 `/admin`을 열거나 미승인 카카오 계정으로 로그인하면 명단을 볼 수 없습니다. |
| 로그아웃과 권한 회수 | 로그아웃 후 `/admin`을 직접 열면 로그인 화면으로 이동합니다. 담당자 권한을 회수한 뒤 새로고침하면 명단을 볼 수 없습니다. |

접수 API를 확인하려면 테스트용 서버가 실행 중인 상태에서 PowerShell로 다음을 실행합니다. 학번은 문자열로 보냅니다.

```powershell
$body = @{
  studentNumber = '00123'
  studentName = '테스트 학생'
} | ConvertTo-Json

Invoke-RestMethod -Method Post `
  -Uri 'http://localhost:3000/api/registrations' `
  -ContentType 'application/json; charset=utf-8' `
  -Body ([System.Text.Encoding]::UTF8.GetBytes($body))
```

첫 요청의 `code`는 `created`, 같은 정보를 다시 제출하면 `already_registered`입니다. 입력 오류와 신청 불가 응답은 PowerShell에서 HTTP 오류로 표시될 수 있습니다.

## 8. 운영 중 일정 변경과 자료 삭제

### 8.1 일정, 정원, 문의처 변경

Supabase **Table Editor → lectures**에서 운영 중인 특강 UUID의 행을 찾아 수정합니다. 저장 후 학생 화면을 다시 열어 표시를 확인합니다. 마감 시각 수정 시 접수 시작 시각보다 뒤인지 확인합니다. 정원을 현재 접수 인원보다 낮게 바꾸면 기존 접수 건은 유지되며 신규 접수는 정원에 도달한 상태로 처리됩니다.

다른 특강을 운영할 때는 `lectures`에 새 행을 추가하고 `ACTIVE_LECTURE_ID`를 새 UUID로 바꾼 다음 재배포합니다. 기존 명단은 이전 특강에 연결된 상태로 남습니다. 학생이 이미 열어 둔 페이지가 있을 수 있으므로 특강 전환은 이전 접수 종료 후 진행하고 변경된 특강 정보를 다시 확인하도록 안내합니다.

### 8.2 보관 기간이 지난 명단 삭제

1. 학교의 보관 기준에 따라 삭제 일정을 정합니다. 이 앱은 정해진 날짜에 자동 삭제하지 않습니다.
2. Supabase에서 해당 특강의 UUID를 확인합니다. SQL Editor에서 아래 조회 쿼리의 예시 UUID를 실제 값으로 바꿔 대상 특강과 삭제 건수를 확인합니다.
3. 삭제 대상과 건수가 맞으면 삭제 쿼리를 실행합니다. 활성 특강의 신청을 삭제하면 정원에 여유가 생길 수 있으므로, 전체 명단을 삭제하기 전에 접수가 마감됐는지 확인합니다.

```sql
select l.id, l.title, count(r.id) as registration_count
from public.lectures l
left join public.registrations r on r.lecture_id = l.id
where l.id = '00000000-0000-4000-8000-000000000000'
group by l.id, l.title;
```

```sql
delete from public.registrations
where lecture_id = '00000000-0000-4000-8000-000000000000';
```

삭제는 앱의 원본 명단에 적용됩니다. 별도로 보관한 내보내기 자료나 화면 캡처가 있다면 학교 기준에 맞게 함께 관리합니다.

## 9. 문제 해결

| 증상 | 확인할 곳 |
| --- | --- |
| `특강 정보를 준비 중입니다` | Supabase URL, 두 키, 특강 UUID가 같은 프로젝트 값인지 확인합니다. SQL을 적용했고 `lectures`에 해당 UUID가 있는지 확인합니다. 배포 환경 변수를 수정했다면 재배포합니다. |
| 접수 기간인데 신청 버튼이 없음 | 한국 시간으로 설정한 시작 및 마감, 정원, 현재 날짜를 확인합니다. `STUDENT_NUMBER_PATTERN`을 변경했다면 정규식 문법을 확인합니다. |
| 로그인 버튼을 사용할 수 없음 | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `APP_URL`이 올바른지 확인합니다. |
| PowerShell에서 npm.ps1 실행이 차단됨 | 같은 명령의 npm을 npm.cmd로 바꿔 실행합니다. 예를 들어 npm.cmd ci, npm.cmd run dev를 사용합니다. |
| 카카오에서 Redirect URI 오류가 표시됨 | Kakao Developers의 REST API 키 설정에 Supabase 콜백 주소 `/auth/v1/callback`이 등록됐는지 확인합니다. |
| 인증 후 다른 주소나 로컬로 이동함 | 접속한 웹앱 주소와 `APP_URL`, Supabase Site URL, Redirect URLs를 확인합니다. Supabase에 등록하는 웹앱 콜백 경로는 `/auth/callback`입니다. |
| 인증을 마치지 못했다는 안내 | Kakao 공급자 활성화, REST API 키, 활성화된 Client Secret, 이메일 없는 사용자 설정, Auth 신규 사용자 허용 설정을 확인합니다. 로그인을 시작한 브라우저에서 같은 흐름으로 완료합니다. |
| 로그인했지만 명단 조회 권한이 없음 | 화면에 표시된 사용자 ID가 올바른 환경의 `admin_users`에 등록됐는지 확인합니다. ID가 다르면 다른 카카오 계정인지 확인합니다. |
| 학생 화면에서 0으로 시작하는 학번을 못 받음 | 학번 입력을 숫자 값으로 변환하는 별도 연동이 없는지, 학번 패턴이 앞자리 0을 허용하는지 확인합니다. 앱은 문자열로 저장합니다. |

문제가 남아 있다면 Vercel 런타임 로그와 Supabase Auth 로그에서 오류 종류와 발생 시각을 대조합니다. 문의할 때는 키, 인증 코드, 학생 학번과 이름을 제거합니다. [Supabase 서버 인증](https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs&queryGroups=framework)
