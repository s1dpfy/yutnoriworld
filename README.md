# 윷놀이 월드

2000년대 웹 감성의 온라인 윷놀이. 친구와 실시간 대전, 컴퓨터와 연습, 방명록, 명예의 전당.

- 서버: Firebase 익명 로그인 + Realtime Database (`fb.js`)
- 데이터베이스 보안 규칙: `database.rules.json` (Firebase 콘솔 → Realtime Database → 규칙에 붙여 넣기)
- 호스팅: Firebase Hosting (https://yutnoriworld.web.app). main에 올리면 GitHub Actions가 사이트와 규칙을 자동 배포 (저장소 Secrets의 FIREBASE_SERVICE_ACCOUNT 필요)

## 글꼴

맥 등 굴림이 없는 기기를 위해 백묵 굴림(Baekmuk Gulim)을 웹 글꼴로 함께 씁니다.
Baekmuk Batang, Baekmuk Dotum, Baekmuk Gulim, and Baekmuk Headline are registered trademarks owned by Kim Jeong-Hwan.
저작권과 사용 허락 문구는 `fonts/BAEKMUK-COPYRIGHT.txt`에 있습니다.
