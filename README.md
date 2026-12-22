# 윷놀이 월드

2000년대 웹 감성의 온라인 윷놀이. 친구와 실시간 대전, 컴퓨터와 연습, 방명록, 명예의 전당.

- 서버: Firebase 익명 로그인 + Realtime Database (`fb.js`)
- 데이터베이스 보안 규칙: `database.rules.json` (Firebase 콘솔 → Realtime Database → 규칙에 붙여 넣기)
- 호스팅: Firebase Hosting (https://yutnoriworld.web.app). main에 올리면 GitHub Actions가 사이트와 규칙을 자동 배포 (저장소 Secrets의 FIREBASE_SERVICE_ACCOUNT 필요)
