# Kiyam

Social app: React Native (Expo, mobile + web) · Spring Boot 3 · PostgreSQL.

## Run it

1. **Database**
   ```bash
   docker compose up -d
   ```
2. **Backend** (Java 17+, Maven)
   ```bash
   cd backend && mvn spring-boot:run
   ```
   Runs on http://localhost:8080. On first start it seeds 5 sample users (`amel`, `sami`, `lina`, `karim`, `nour`), password `password123`.
3. **App**
   ```bash
   cd app
   npm install
   npx expo install --fix      
   cp .env.example .env        
   npx expo start              # press a / i / w for Android / iOS / web
   ```

## What's in the frontend
- Sign up / sign in, persisted session
- Feed with infinite scroll, pull to refresh, people suggestions
- Post card split into reusable parts: `PostHeader`, `PostText`, `PostMedia`, `PostReactions`, `PostActions`, `PostComments`, `CommentInput` (`app/src/components/post`)
- Reactions (tap = like, long-press = Like/Love/Haha/Wow/Sad), comments, share, delete
- Create post with photo or video; video playback in posts and a full-screen Reels tab
- Explore with search for people and posts, follow / unfollow
- Profiles, edit profile with avatar upload
- End-to-end encrypted chat (NaCl box, keys generated on-device; the server stores ciphertext only)
- Notifications with unread badge
- English / French / Arabic with RTL layout, light / dark / system theme
- Account deletion (password confirmed; removes posts, comments, reactions, follows, messages, notifications, files)

## Known limits (backend to be enhanced later)
- Chat uses 4s polling, not WebSockets yet
- Chat private keys live on the device; signing in on a new device creates a new key, so older messages can't be read there
- Seeded users have placeholder public keys (no device holds their private key), so they can't read replies
- Media is stored on local disk (`backend/uploads`); move to object storage for production
- Set `JWT_SECRET` before deploying
